<?php
// What a mail says of its rows (2026-12-25, setaside): a group's summary of a column the layout hides, a total of a column that has "$" in some of its values, a report
// saved sorted by "#", a call's result in another call, and what a snippet takes for a quote. php t_mailsum.php MIRROR BUILD [part]    parts: bands money sort amounts quotes rewrite notes whole names order
$PART = isset($argv[3]) ? $argv[3] : '';
define('PENUMBRA_VIS_MAX_ROWS_HARD', 50);   // (2026-12-26, quotefix) so that 51 rows are too many for the page that draws a mail's charts
require __DIR__ . '/boot_sched.php';
$GLOBALS['DB']['columns'] = 1;   // (2026-12-29, notelook) the journal's table has IS_PRIVATE, as live's: asked once, by whichever part comes first
$on = function ($p) use ($PART) { return $PART === '' || $PART === $p; };
$J = function ($x) { return json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR); };
$bands = function ($h) { preg_match_all('~(?:Sum|Average|Min|Max|Count|Distinct|Blank|Mode|Antimode|Median) of [^:<]+: [^<]*~', $h, $m); return array_map(function ($x) { return trim(html_entity_decode($x, ENT_QUOTES, 'UTF-8')); }, $m[0]); };
$src = file_get_contents(APP . '/schedule_runner.php');
$ROWS = array(
    array('ID' => 'P-1', 'DEPT' => 'Art', 'PI' => 'Lee', 'TAGS' => 'A|B', 'AMOUNT' => '$1,250.50', 'MIX' => '$5', 'DAY' => '1/15/2026', 'ACTIVE' => '@@JSON[{"PT_ID":"1","QTY":"5"},{"PT_ID":"2","QTY":"6"}]'),
    array('ID' => 'P-2', 'DEPT' => 'Art', 'PI' => 'Kim', 'TAGS' => 'A', 'AMOUNT' => '$300.00', 'MIX' => '7', 'DAY' => '12/5/2025', 'ACTIVE' => '@@JSON[{"PT_ID":"3","QTY":"1"}]'),
    array('ID' => 'P-3', 'DEPT' => 'Bio', 'PI' => 'Kim', 'TAGS' => 'B', 'AMOUNT' => '$75.25', 'MIX' => '$9', 'DAY' => '2/1/2026', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-4', 'DEPT' => 'Bio', 'PI' => 'Lee', 'TAGS' => 'A|C', 'AMOUNT' => '', 'MIX' => '', 'DAY' => '', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-5', 'DEPT' => 'Bio', 'PI' => 'Kim', 'TAGS' => 'C', 'AMOUNT' => '$75.25', 'MIX' => '$1', 'DAY' => '3/1/2026', 'ACTIVE' => '@@JSON[{"PT_ID":"4","QTY":"2"}]'));
$ALL = array('#', 0, 1, 2, 3, 4, 5, 6, 7);
$lay = function ($hide, $gb, $agg, $more = array()) use ($ALL) { return array_merge(array('columnOrder' => $ALL, 'visibleColumns' => array_values(array_diff($ALL, (array)$hide)), 'groupBy' => $gb, 'groupAgg' => $agg), $more); };

// ================================================================================ a band's summary of a column that does not show
if ($on('bands')) {
    $F = array(array('key' => 'due', 'type' => 'date', 'label' => 'Due'), array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
    t_store(array('due' => array('P-1' => '2026-09-01', 'P-2' => '2026-05-01', 'P-5' => '2026-06-01'), 'step' => array('P-1' => 'Call', 'P-3' => 'Call', 'P-4' => 'Send')));
    $want = array('sum' => 'Sum of AMOUNT: $1,550.50 / Sum of AMOUNT: $150.50', 'max' => 'Max of AMOUNT: $1,250.50 / Max of AMOUNT: $75.25', 'count_blank' => '', 'mode' => '');
    foreach (array('sum', 'avg', 'min', 'max', 'median', 'count', 'count_distinct', 'count_blank', 'mode', 'antimode') as $t) {
        $s = $bands(t_email(t_run($ROWS, $lay(array(), 'DEPT', array('column' => 'AMOUNT', 'type' => $t))))); $r = t_run($ROWS, $lay(4, 'DEPT', array('column' => 'AMOUNT', 'type' => $t))); $h = $bands(t_email($r));
        chk("HB-$t: a hidden column's $t is on both bands, as when it shows", $h && $h === $s && (empty($want[$t]) || implode(' / ', $h) === $want[$t]), $J(array('hidden' => $h, 'shown' => $s)));
    }
    $cols = array(); foreach ($r['data'] as $g) $cols = array_merge($cols, array_keys(reset($g))); chk('HB-stays: ...and the column stays out of the rows', !in_array('AMOUNT', $cols, true) && in_array('MIX', $cols, true), $J(array_values(array_unique($cols))));
    // two levels, the band above them, a level split by a delimiter (a row in several groups: once above them), the level's own column hidden, a column of days
    foreach (array('levels' => array('DEPT,PI', 4), 'levels-2' => array('PI,DEPT', 4), 'levels-hidden-too' => array('DEPT,PI', array(1, 2, 4)), 'split' => array('TAGS:dpipe', 4), 'split-under' => array('DEPT,TAGS:dpipe', 4), 'split-above' => array('TAGS:dpipe,DEPT', 4)) as $k => $c) {
        $s = $bands(t_email(t_run($ROWS, $lay(array(), $c[0], array('column' => 'AMOUNT', 'type' => 'sum'))))); $h = $bands(t_email(t_run($ROWS, $lay($c[1], $c[0], array('column' => 'AMOUNT', 'type' => 'sum')))));
        chk("HB-$k: $c[0], every band", count($h) > 2 && $h === $s, $J(array('hidden' => $h, 'shown' => $s)));
    }
    $s = $bands(t_email(t_run($ROWS, $lay(array(), 'DEPT', array('column' => 'DEPT', 'type' => 'count'))))); $h = $bands(t_email(t_run($ROWS, $lay(1, 'DEPT', array('column' => 'DEPT', 'type' => 'count')))));
    chk("HB-own: the count of the grouped column itself, hidden", $h && $h === $s, $J(array($h, $s)));
    $h = $bands(t_email(t_run($ROWS, $lay(6, 'DEPT', array('column' => 'DAY', 'type' => 'max'))))); $s = $bands(t_email(t_run($ROWS, $lay(array(), 'DEPT', array('column' => 'DAY', 'type' => 'max')))));
    chk('HB-day: the latest of a hidden column of days', count($h) === 2 && $h === $s, $J(array($h, $s)));
    // a journal column that is hidden, a value in a nested table
    foreach (array('Due' => 'max', 'Next step' => 'mode', 'Next step ' => 'count_blank') as $c => $t) { $c = trim($c); $o = array();
        foreach (array(0, 1) as $hid) { $st = $lay(array(), 'DEPT', array('column' => $c, 'type' => $t)); $st['columnOrder'] = array_merge($ALL, array('__JOURNAL_FIELD__due', '__JOURNAL_FIELD__step')); $st['visibleColumns'] = $hid ? $ALL : $st['columnOrder']; $r = t_run($ROWS, t_state($F, array(), $st)); $o[$hid] = $bands(t_email($r)); }
        chk("HB-journal $c $t: hidden as shown", $o[1] && $o[1] === $o[0], $J($o)); }
    $h = $bands(t_email(t_run($ROWS, $lay(7, 'DEPT', array('column' => 'QTY', 'type' => 'sum'))))); chk('HB-nested: a hidden nested table\'s column', strpos(implode(' / ', $h), 'Sum of QTY: 12') === 0, $J($h));
    // the mail's own filter by the summary, the cards' headings, and the three places that write a group's name in a PDF
    $r = t_run($ROWS, $lay(4, 'DEPT', array('column' => 'AMOUNT', 'type' => 'sum')));
    foreach (array('Sum of AMOUNT > 1000' => 'Art', 'Sum of AMOUNT < 1000' => 'Bio', 'PI = Kim and Sum of AMOUNT > 100' => 'Art Bio', 'Sum of AMOUNT > 9000' => '') as $f => $w) { $x = apply_search_filter_via_raw($r, $f); $k = implode(' ', array_keys($x['data'])); chk("HB-filter: $f keeps " . ($w === '' ? 'none' : $w), $k === $w, $k); }
    $x = apply_search_filter_via_raw($r, 'PI = Kim'); chk('HB-filter-band: a filter on the rows: the bands are of the rows left', $bands(t_email($x)) === array('Sum of AMOUNT: $300.00', 'Sum of AMOUNT: $150.50'), $J($bands(t_email($x))));
    $o = array(); foreach (array(array(), 4) as $hide) { $c = t_run($ROWS, t_state($F, array('cards' => array('open' => true, 'sent' => array('title' => 'ID', 'fields' => array('ID', 'PI')))), $lay($hide, 'DEPT', array('column' => 'AMOUNT', 'type' => 'sum')))); $o[] = $bands(t_email($c)); }
    chk('HB-cards: the headings of cards', count($o[1]) === 2 && $o[1] === $o[0], $J($o));
    foreach (array('main' => array('$processedData', '$groupAggSettings', '$_g'), 'recipient' => array('$prData', '$prGroupAgg', '$_prG'), 'recipient-filter' => array('$prFilteredData', '$_prfGroupAgg', '$_prfG')) as $k => $v) {
        $a = strpos($src, 'foreach (penumbra_calc_rows_shown_any(' . $v[0] . ", 'grouped') as " . $v[2] . 'Name'); $e = $a === false ? false : strpos($src, 'if (' . $v[2] . "AggText === null) " . $v[2] . "AggText = '';", $a); $e = $e === false ? false : strpos($src, '}', $e); $o = array();
        foreach (array(array(), 4) as $hide) { $c = t_run($ROWS, $lay($hide, 'DEPT', array('column' => 'AMOUNT', 'type' => 'sum'))); $got = array(); $processedData = $prData = $prFilteredData = $c['data']; $groupAggSettings = $prGroupAgg = $_prfGroupAgg = $c['groupAgg'];
            if ($e !== false) eval(substr($src, $a, $e + 1 - $a) . ' $got[] = ' . $v[2] . 'AggText; }'); $o[] = $got; }
        chk("HB-pdf-$k: a group's name in a PDF ($k)", count($o[1]) === 2 && $o[1] === $o[0] && strpos($o[1][0], '1,550.50') !== false, $J($o));
    }
    // rows filtered for one recipient come with their own groups' cells: the mail and its PDF take that result's, not the whole report's
    $w = array(); foreach (array('$prfGroupAgg', '$_prfGroupAgg') as $v) $w[] = substr_count($src, $v . " = isset(\$prfApiResult['groupAgg']) ? \$prfApiResult['groupAgg'] : null;"); chk('HB-whose: the rows of one recipient bring their own summary', $w === array(1, 1), $J($w));
    // a result handed on as the state (a filter does so) keeps nothing of the run before: another column's cells; and cells that are not these rows' are not used
    $a = t_run($ROWS, $lay(4, 'DEPT', array('column' => 'AMOUNT', 'type' => 'sum'))); $st = $lay(array(), 'DEPT', array('column' => 'AMOUNT', 'type' => 'sum')); $st['groupAgg'] = $a['groupAgg']; $two = $ROWS; $two[0]['AMOUNT'] = '$1.00'; $h = $bands(t_email(t_run($two, $st)));
    chk('HB-stale: the cells of the run before are not this one\'s', $h === array('Sum of AMOUNT: $301.00', 'Sum of AMOUNT: $150.50'), $J($h));
    if (function_exists('_cf_group_agg_rows') && isset($a['groupAgg']['kept'])) { $g = $a['groupAgg']; chk('HB-count: a group with another number of rows is read as it is', _cf_group_agg_rows(array(array('X' => 1)), $g, 'Art') === array(array('X' => 1)) && count(_cf_group_agg_rows(array(array(), array()), $g, 'Art')) === 2, $J(array_keys($g['kept']))); }
    else chk('HB-count: a group with another number of rows is read as it is', false, 'no cells are kept');
}

// ================================================================================ a total of its own accord: a column of money, "$" in every value
if ($on('money')) {
    if (!function_exists('penumbra_money_columns')) { function penumbra_money_columns($rows) { return array('A' => null, 'B' => null, 'C' => null); } }   // (a build without it: red, not dead)
    $foot = function ($rows, $st, $k = null) { $GLOBALS['penumbra_money_cols'] = null; if ($k !== null) $st['_moneyCols'] = penumbra_money_columns($k); $r = t_run($rows, $st); $l = t_rows(t_email($r)); return array(end($l), $r); };
    $sh = array('columnOrder' => $ALL, 'visibleColumns' => array('#', 0, 4, 5));
    list($l, $r) = $foot($ROWS, $sh); chk('MC-mail: a total under the column of amounts, none under the one with "$" in some values', strpos($l, '$1,701.00') !== false && strpos($l, '22') === false, $l);
    $x = t_xlsx(generate_xlsx_string($r, 'theme-default')); $e = $x['rows'] ? end($x['rows'][0]) : ''; chk('MC-excel: ...and in Excel', strpos($e, '1701') !== false && strpos($e, '22') === false, $J($e));
    ob_start(); $p = _renderPdfTotalRow($r['data'], array_keys($r['data'][0]), 'font-weight:bold;', '#336699'); ob_end_clean(); $p = strip_tags(str_replace('<', ' <', (string)$p)); chk('MC-pdf: ...and in a PDF', strpos($p, '1,701.00') !== false && strpos($p, '22') === false, $p);
    $only = $ROWS; $only[1]['MIX'] = '$7'; list($l) = $foot($only, $sh); chk('MC-all: with "$" in every value it has one (a blank is no value)', strpos($l, '$22') !== false, $l);
    // asked of the report's first 100 rows, once: a group whose own rows all have "$" goes by the report's, as do the rows a filter leaves
    $g = array('columnOrder' => $ALL, 'visibleColumns' => array('#', 0, 1, 4, 5), 'groupBy' => 'DEPT'); list(, $r) = $foot($ROWS, $g, $ROWS); $t = implode(' / ', t_rows(t_email($r)));
    chk('MC-group: a group goes by the report, not by its own rows', strpos($t, '$1,550.50') !== false && strpos($t, '$150.50') !== false && strpos($t, '$10') === false, $t);
    $many = array(); for ($i = 0; $i < 130; $i++) $many[] = array('ID' => "R$i", 'A' => $i < 100 ? '$1' : '2', 'B' => $i < 100 ? '' : '$1', 'C' => '$1'); $m = penumbra_money_columns($many);
    chk('MC-hundred: the first 100 rows decide: money though later values have no "$"; one with values only after them is none', $m['A'] === true && $m['B'] === false && $m['C'] === true, $J($m));
    chk('MC-chosen: a total chosen with the report stays', strpos($foot($ROWS, $sh + array('columnSummaries' => array('MIX' => 'sum')))[0], '22') !== false, $foot($ROWS, $sh + array('columnSummaries' => array('MIX' => 'sum')))[0]);
    // the run itself: asked of all rows, before the layout or a filter takes any
    $f = strpos($src, 'function execute_scheduled_report('); $a = strpos($src, "\$state['_moneyCols'] = penumbra_money_columns(\$flat_rows);", $f); $b = strpos($src, 'apply_state_logic($flat_rows, $state', $f);
    chk('MC-run: the run asks it of the report\'s rows, before its layout', $f && $a && $b && $a < $b, $J(array($f, $a, $b)));
}

// ================================================================================ a report saved sorted by "#"
if ($on('sort')) {
    $ids = function ($r) { $o = array(); foreach ($r['data'] as $v) { if (isset($v['ID'])) $o[] = $v['ID']; else foreach ($v as $q) $o[] = $q['ID']; } return str_replace('P-', '', implode(' ', $o)); };
    $n = function ($d) { return array('colIndex' => '#', 'colIdentifier' => '#', 'direction' => $d); }; $pi = array('colIndex' => 2, 'colIdentifier' => 'PI', 'direction' => 'asc'); $id = array('colIndex' => 0, 'colIdentifier' => 'ID', 'direction' => 'asc');
    foreach (array('desc' => array(array($n('desc')), '5 4 3 2 1'), 'asc' => array(array($n('asc')), '1 2 3 4 5'), 'PI, then # desc' => array(array($pi, $n('desc')), '5 3 2 4 1'), 'PI, then # asc' => array(array($pi, $n('asc')), '2 3 5 1 4'), '# desc, then ID' => array(array($n('desc'), $id), '5 4 3 2 1')) as $k => $c)
        chk("SN $k", $ids(t_run($ROWS, array('sortCriteria' => $c[0]))) === $c[1], $ids(t_run($ROWS, array('sortCriteria' => $c[0]))));
    chk('SN grouped, # desc', $ids(t_run($ROWS, array('groupBy' => 'DEPT', 'sortCriteria' => array($n('desc'))))) === '2 1 5 4 3', $ids(t_run($ROWS, array('groupBy' => 'DEPT', 'sortCriteria' => array($n('desc'))))));
}

// ================================================================================ a call's result handed on to the call it stands in (all three engines: the parity suite's corpus, nest_*)
if ($on('amounts')) {
    $R = array(array('ID' => 'P-1', 'PI' => 'Smith, Ann', 'STATUS' => 'Open', 'BAL' => '$1,250.50', 'AMT' => '2,000', 'MON' => '09', 'CODE' => '010'), array('ID' => 'P-2', 'PI' => 'Lee (Bo', 'STATUS' => 'Open', 'BAL' => '$90.00', 'AMT' => '300', 'MON' => '07', 'CODE' => '007'), array('ID' => 'P-3', 'PI' => 'Lee (Bo', 'STATUS' => 'Closed', 'BAL' => '($500.00)', 'AMT' => '-50', 'MON' => '08', 'CODE' => '001'));
    $say = function ($s) use ($R) { return trim(preg_replace('~^<div style="font-size: 12px[^>]*>(.*)</div>$~s', '$1', execute_email_snippet($s, $R, array_keys($R[0]), 'flat'))); };
    foreach (array('round(max(BAL), 0)' => '1,251', 'abs(max(BAL))' => '1,250.5', 'abs(min(BAL))' => '500', 'case(1 = 1, max(BAL), 0)' => '$1,250.50', 'calc(max(BAL) * 2)' => '2,501', 'calc(5-min(AMT))' => '55', 'calc(min(BAL) - 1)' => '-501', 'count(AMT = max(AMT))' => '1',
        'count(BAL = min(BAL))' => '1', 'case(max(BAL) > 1000, max(BAL), none)' => '$1,250.50', 'case(min(BAL) < 0, yes, no)' => 'yes', 'round(rank(1, BAL), 1)' => '1,250.5', "calc(lookup(BAL, ID = P-1) * 2)" => '2,501', "round(lookup(BAL, ID = P-1), 0)" => '1,251',
        "case(mode(STATUS) = 'Open', most are open, 0)" => 'most are open', "case(mode(STATUS) = 'OPEN', 1, 0)" => '1', "case(lookup(PI, ID = P-1) = 'Smith, Ann', Ann, somebody)" => 'Ann', "case(mode(PI) != 'Lee (Bo', 1, 2)" => '2', "string(uppercase, case(1 = 1, 'Smith, Ann', 0))" => 'SMITH, ANN',
        "case(1 = 1, case(1 = 1, 'a, b (c)', 0), 0)" => 'a, b (c)', "case(1 = 1, string(uppercase, 'x (y'), 0) end" => 'X (Y end', 'max(BAL) of sum(BAL)' => '$1,250.50 of 840.5', 'calc(round(sum(BAL), 0) * 2)' => '1,682', "case('07' = '7', same, other)" => 'other', "case(max(BAL, STATUS = Nobody) = empty, none, some)" => null,
        'sum(AMT, AMT < max(AMT))' => '250', 'case(count(AMT = max(AMT)) = 1, one, many)' => 'one', "calc(case(1 = 1, max(BAL), 0) + 1)" => '1,251.5', "string(length, max(BAL))" => '9', 'calc(lookup(BAL, ID = P-3) + 1)' => '-499', 'calc(5-lookup(AMT, ID = P-3))' => '55', 'calc(max(MON) + 1)' => '10', 'calc(lookup(CODE, ID = P-1) + 1)' => '11', "case(1 = 1, string(uppercase, 'total 5000, x'), 0)" => 'TOTAL 5000, X',
        "string(uppercase, 'total 5000, x')" => 'TOTAL 5000, X') as $s => $w) {
        if ($w === null) continue; $g = $say($s); chk('MA ' . $s, $g === $w, $g); }
}

// ================================================================================ quotes in Custom Code: what only the mail has (the rest: the parity suite's corpus)
if ($on('quotes')) {
    $C = array_merge(array_keys($ROWS[0]), array("DEAN'S PICK", 'PAID, NET (K)')); $R = $ROWS; foreach (array('yes', 'no', 'yes', '', 'no') as $i => $v) { $R[$i]["DEAN'S PICK"] = $v; $R[$i]['PAID, NET (K)'] = (string)($i + 1); }
    $say = function ($s) use ($R, $C) { return trim(preg_replace('~^<div style="font-size: 12px[^>]*>(.*)</div>$~s', '$1', execute_email_snippet($s, $R, $C, 'flat'))); };
    foreach (array('<div style="width: calc(100% - 10px)">count()</div>' => '<div style="width: calc(100% - 10px)">5</div>', "<div style='width: min(100%, 600px); height: max(5em, var(--h))'>count()</div>" => "<div style='width: min(100%, 600px); height: max(5em, var(--h))'>5</div>",
        '<div style="width: calc(count() * 10)px">x</div>' => '<div style="width: 50px">x</div>', '<div style="width: count()%" title="max(ID) of count()">x</div>' => null, '<a href="https://example.edu/?n=count()">go</a>' => '<a href="https://example.edu/?n=5">go</a>',
        '<p title="round(calc(count() / 2), 0)% done">x</p>' => '<p title="3% done">x</p>', 'He said "calc(100% - 10px)"' => null, 'case( and "count()"' => 'case( and "5"', 'round( and <div style="width: calc(100% - 10px)">count()</div>' => 'round( and <div style="width: calc(100% - 10px)">5</div>', 'round( "2" and count(DEPT = "Art") rows' => 'round( "2" and 2 rows', '"count()" and web(on screen) case(1 = 1, "count(DEPT = Art) of them", 0)' => '"5" and  2 of them') as $s => $w) {
        if ($w === null) continue; $g = $say($s); chk('MQ ' . $s, $g === $w, $g); }
    // the table's rules and what only one place shows, with an apostrophe in a name or in the text
    foreach (array("count({Dean's pick} = yes, all) of count(PI = Lee, all)" => '2 of 2', "sum({PAID, NET (K)}) in all, count({PAID, NET (K)} > 3) big" => '15 in all, 2 big', "format(row, {Dean's pick} = yes, 'color: red') count() rows" => '5 rows', "format(cell, AMOUNT, Dean's pick = no, 'color: red') sum(MIX) in all" => '22 in all', "rewrite(Dean's pick, {val}!) count()" => '5', "heatmap(Dean's pick, low, high) count()" => '5', "sparkline_cell(PI, Dean's pick|MIX) count()" => '5',
        "web(the dean's list) count()" => '5', "noweb(the dean's count()) sum(MIX)" => "the dean's 5 22", "action(trigger, Dean's list, 'download_csv') count()" => '5') as $s => $w) { if ($w === null) continue; $g = trim(preg_replace('/\s+/', ' ', strip_tags($say($s)))); chk('MQ rule ' . $s, $g === $w, $g); }
    $f = parse_format_rules("format(row, {Dean's pick} = yes, 'color: red') format(cell, AMOUNT, AMOUNT > 100, 'color: blue')"); chk('MQ rules read: both, whole', count($f) === 2 && $f[0]['condition'] === "{Dean's pick} = yes" && $f[0]['style'] === 'color: red' && $f[1]['targetColumn'] === 'AMOUNT', $J($f));
    $f = parse_heatmap_rules("heatmap(cell, Dean's pick, ramp=warm) heatmap(cell, AMOUNT, ramp=cool)"); chk('MQ heatmaps read', count($f) === 2 && $f[0]['columns'] === array("DEAN'S PICK") && $f[0]['ramp'] === 'warm' && $f[1]['columns'] === array('AMOUNT'), $J($f));
    $f = parse_rewrite_rules("sparkline_cell(PI, Dean's pick|MIX) sparkline_cell(ID, MIX|AMOUNT)"); chk('MQ sparklines read', count($f) === 2 && $f[0]['_spark']['cols'] === array("Dean's pick", 'MIX') && $f[1]['_spark']['cols'] === array('MIX', 'AMOUNT'), $J($f));
    $f = parse_rewrite_rules("rewrite(Dean's pick, {val}!) rewrite(PI, 'Dr. {val}')"); chk('MQ rewrites read', count($f) === 2 && $f[0]['template'] === '{val}!' && $f[1]['template'] === 'Dr. {val}', $J($f));
    $v = penumbra_vis_extract("The dean's chart: vis(bar, Dean's pick, AMOUNT, 'Awards (by pick)') and count()"); $c = reset($v['calls']);
    chk('MQ chart: its call ends where it ends', $c === "vis(bar, Dean's pick, AMOUNT, 'Awards (by pick)')" && penumbra_vis_call_args($c) === array('bar', "Dean's pick", 'AMOUNT', "'Awards (by pick)'"), $J($v));
    // ...and a text in single quotes with an attribute in single quotes, as many reports have it: such a quote stands after a letter; words with an apostrophe, a comma, parentheses in it
    $A = "'<b style='color:red'>Don't (a), we can't</b> '"; $gap = function ($h) { return trim(preg_replace('/\s+/', ' ', strip_tags($h))); };
    foreach (array("case(1 = 1, $A, 0) of count()" => "'Don't (a), we can't ' of 5", "case(1 = 2, 'raw|<i style='color:red;font-weight:bold'>a (b), c</i> ', 'none') of count()" => 'none of 5', "case(1 = 1, 'The dean's list, it's (count())', 0)" => "The dean's list, it's (5)",
        "case(1 = 1, 'The dean's 1) list', 0) of count()" => "The dean's 1) list of 5", "case(1 = 2, '<b title='red'>1) x</b>', 'none') of count()" => 'none of 5', "case(string(length, 'It's count() a') = 14, 'yes', 'no')" => 'yes', "case(string(length, 'It's count() of the dean's') = 26, 'yes', 'no')" => 'yes',
        'case(1 = 1, "case(2 = 2, \'The dean\'s 1) list\', 0)", 0) of count()' => "The dean's 1) list of 5", 'case(1 = 1, "case(2 = 3, \'<b title=\'red\'>1) x</b>\', \'none\')", 0) of count()' => 'none of 5',
        "count({Dean's pick} = yes) and count({Dean's pick} = no)" => '2 and 2', "(count({Dean's pick} = yes) in '24)" => "(2 in '24)", "count({Dean's pick} = yes) for the boys' team :)" => "2 for the boys' team :)", "case(1 = 1, 'yes', 'no') (count() in '24)" => "yes (5 in '24)",
        "web($A) count()" => '5', "noweb($A) count()" => "'Don't (a), we can't ' 5", "action(infobox, Things to Know, 'raw|<span style='color:red'>x (a, b)</span> ') count()" => '5', "action(infobox, 'Things', 'raw|It's the dean's (a), b') count()" => '5',
        "format(row, PI = 'Lee', 'color: red') count() rows" => '5 rows', "format(cell, PI, PI = 'It's (a)', 'color: red') sum(MIX) in all" => '22 in all', "rewrite(PI, $A) count()" => '5', "sparkline_cell(PI, 'It's (a)') count()" => '5') as $s => $w) { $g = $gap($say($s)); chk('MQ attr ' . $s, $g === $w, $g); }
    $f = parse_format_rules("format(row, PI = 'It's (a)', 'color: red') format(cell, AMOUNT, AMOUNT > 100, 'color: blue')"); chk('MQ attr rules read', count($f) === 2 && $f[0]['condition'] === "PI = 'It\x03\x03s (a)'" && $f[0]['style'] === 'color: red' && $f[1]['targetColumn'] === 'AMOUNT', $J($f));
    $f = parse_heatmap_rules("heatmap(cell, 'Dean's (pick)', ramp=warm) heatmap(cell, AMOUNT, ramp=cool) heatmap(cell, 'MIX', ramp=cool)"); chk('MQ attr heatmaps read', count($f) === 3 && $f[2]['columns'] === array('MIX') && $f[0]['columns'] === array("DEAN'S (PICK)") && $f[0]['ramp'] === 'warm' && $f[1]['columns'] === array('AMOUNT'), $J($f));
    $f = parse_rewrite_rules("rewrite(PI, $A) rewrite(ID, 'Dr. {val}') sparkline_cell(DEPT, 'Dean's (pick)|MIX') sparkline_cell(ID, MIX|AMOUNT)"); chk('MQ attr rewrites read', count($f) === 4 && $f[0]['template'] === $A && $f[1]['template'] === 'Dr. {val}' && $f[2]['_spark']['cols'] === array("Dean's (pick)", 'MIX') && $f[3]['_spark']['cols'] === array('MIX', 'AMOUNT'), $J($f));
    $v = penumbra_vis_extract("Charts: vis(bar, PI, AMOUNT, $A) and vis(pie, PI) and count()"); $c = array_values($v['calls']);
    chk('MQ attr charts: each call ends where it ends', count($c) === 2 && $c[0] === "vis(bar, PI, AMOUNT, $A)" && $c[1] === 'vis(pie, PI)' && penumbra_vis_call_args($c[0]) === array('bar', 'PI', 'AMOUNT', $A), $J($v));
    $f = parse_format_args("bar, $A, 'It's the dean's (a), b', 'O\\'Neil', {Sponsors' share, net}, 'z"); chk('MQ attr arguments', $f === array('bar', $A, "It's the dean's (a), b", "O'Neil", "{Sponsors' share, net}", "'z"), $J($f));
    // ...a long text in a call, and an odd quote with more quotes behind it: PCRE gave up on both (its stack is small, and it took one turn a character), and the mail had no text at all
    $long = function ($s, $n = 40000) { return str_repeat($s, (int)ceil($n / strlen($s))); }; $seen = function ($g) { return strlen($g) . ' characters: ' . substr($g, 0, 60) . ' ... ' . substr($g, -60); };
    foreach (array('plain words' => $long('The awards of the year '), 'an apostrophe in a word' => $long("The dean's awards "), "one at a word's end" => $long("The deans' awards and the boys' teams "), 'tags' => $long('<b class="a">x</b> '), 'parentheses' => $long('The awards (new ones) '), 'an odd quote' => '5" pipe ' . $long('The awards of the year '),
        'in quotes' => "'" . $long("The dean's awards (all of them, by year) ") . "'", "in quotes, an apostrophe at a word's end" => "'" . $long("The deans' awards and the boys' teams ") . "'", 'in quotes, tags' => "'raw|" . $long("<b class='a'>x</b> ") . "'") as $k => $t) {
        $g = $say('case(1 = 1, ' . $t . ', 2) of count()'); chk('MQ long, ' . $k, strlen($g) > 39000 && substr($g, -5) === ' of 5' && strpos($g, 'case(') === false, $seen($g)); }
    foreach (array('5" pipe' => '<b class="a">x</b> ', "the boys' team" => "<b class='a'>x</b> ") as $t => $more) { $g = $say("count() case(1 = 1, $t, 2) and " . str_repeat($more, 200) . 'count()'); chk('MQ odd quote, ' . $t, strpos($g, "5 $t and <b") === 0 && substr($g, -6) === '</b> 5', $seen($g)); }
    // (2026-12-26, quotefix) an odd quote mark in a call's own parentheses is a character: it ran on to the end of the call, and web() round it left its name and ) in the mail
    foreach (array("case(1 = 1, Awards (FY '24), no) end" => "Awards (FY '24) end", 'case(1 = 1, Pipes (6" wide), no) end' => 'Pipes (6" wide) end', "case(1 = 1, FY '24, no) end" => "FY '24 end", "case(1 = 1, the dogs' (a), no) end" => "the dogs' (a) end",
        "case(1 = 1, 'a, b', (FY '24)) end" => 'a, b end', "case(1 = 2, no, (FY '24)) end" => "(FY '24) end", "case((DEPT = 'a, b') and (FY '24), yes, no) end" => 'no end', "string(uppercase, (fy '24)) of count()" => "(FY '24) of 5", "case(1 = 1, {Dean's pick} of (FY '24), no) end" => "{Dean's pick} of (FY '24) end",
        "case(1 = 1, case(1 = 1, Awards (FY '24), 0), no) end" => "Awards (FY '24) end", "web(<b>case(1 = 1, Awards (FY '24), no)</b>) end" => 'end', "noweb(<b>case(1 = 1, Awards (FY '24), no)</b>) end" => "Awards (FY '24) end", "(FY '24) case(1 = 1, Awards (FY '25), no) end" => "(FY '24) Awards (FY '25) end",
        "web(case(1 = 1, 'it\'s (many', 'few')) end" => 'end', "noweb(case(1 = 1, 'it\'s (many', 'few')) end" => "it's (many end", "1) first count() a smile :) count()" => '1) first 5 a smile :) 5', "string(length, (FY '24)) count()" => '8 5', "1) case(1 = 1, (see 'a), b (c'), no) end" => "1) (see 'a), b (c') end") as $s => $w) { $g = $gap($say($s)); chk('MQ odd in a call ' . $s, $g === $w, $g); }
    // ...the marks themselves, on texts t_quote.py has for the page. ’ and ” stand for the marked ones
    foreach (array("(FY '24) count() (6\" pipe)" => "(FY ’24) count() (6” pipe)", "(the dean's list) and (FY '24)" => "(the dean's list) and (FY ’24)", "(the \"a (b\" c) d\" e) count()" => "(the ”a (b” c) d” e) count()", "(the \":)\" smile) (FY '24)" => "(the ”:)\" smile) (FY ’24)",
        "case(1 = 1, 'a) b', (6\" pipe))" => "case(1 = 1, 'a) b', (6” pipe))", "case(1 = 1, 'it\\'s (a', (FY '24))" => "case(1 = 1, 'it\\'s (a', (FY ’24))", "(FY '24) `(it's \"` count()" => "(FY ’24) `(it's \"` count()", "count(PI = 'Smith) (FY '24" => null, "(FY '24) and (FY '25) count()" => null, "case(1 = 1, 'Awards (FY \\'24)', no)" => null, "count() (FY '24) case(1 = 1, 'x', no)" => "count() (FY ’24) case(1 = 1, 'x', no)", "count()) (FY '24)" => "count()) (FY ’24)", "1) the list (FY '24) :) count(PI = 'x')" => "1) the list (FY ’24) :) count(PI = 'x')", "(FY '24) case(1 = 1, Awards (FY '25), no)" => "(FY ’24) case(1 = 1, Awards (FY ’25), no)",
        "case(1 = 1, (TYPE = 'a, b') and (FY '24), no)" => "case(1 = 1, (TYPE = 'a, b') and (FY ’24), no)", "case(1 = 1, (the \"6' pipe\" and FY '24), no)" => "case(1 = 1, (the \"6' pipe\" and FY ’24), no)", "case(1 = 1, (a 'b (c \"d) e' f) (FY '24), no)" => "case(1 = 1, (a 'b (c \"d) e' f) (FY ’24), no)", "case(1 = 1, \x02:( \"\x02 (FY '24), no)" => "case(1 = 1, \x02:( \"\x02 (FY ’24), no)",
        "(FY '24) [PROMPT;label=Year (FY '25;name=x] count()" => "(FY ’24) [PROMPT;label=Year (FY '25;name=x] count()", "1) (FY '24) and (FY '25) :)" => null, "1) case(1 = 1, 'a) b', no)" => null, "count( (FY '24)" => null, "(the '24 (a) count()" => null, "case(1 = 1, FY '24, no) count()" => "case(1 = 1, FY ’24, no) count()", "Don't" => null) as $s => $w) {
        $m = _snippet_odd_quotes($s); $g = str_replace(array("\x03\x03", "\x04\x04"), array('’', '”'), $m); chk('MQ odd, marked: ' . str_replace("\x02", '|', $s), $g === ($w === null ? $s : $w) && _snippet_odd_back($m) === $s, str_replace("\x02", '|', $g)); }
    // ...a // comment behind an odd quote mark, with another one in it, went out in the mail; a // in a text, a tag, an address is none
    foreach (array("Don't worry\n// it's a note\ncount()" => "Don't worry 5", "The dogs' bowl count()\n// don't\n" => "The dogs' bowl 5", '5" pipe // 6" pipe' . "\ncount()" => '5" pipe // 6" pipe 5', "case(1 = 1, Awards (FY '24), no) // it's\ncount()" => "Awards (FY '24) 5",
        "case(1 = 1, Awards (FY '24), no)\n// a note\nweb(<b>case(1 = 1, 'it\'s many', 'few')</b>) case(1 = 1, (FY '25), no)" => "Awards (FY '24) (FY '25)", "noweb(Don't worry\n// it's a note\ncount())" => "Don't worry 5",
        "case(1 = 1, 'a // b', no) // it's" => 'a // b', "He said \"a // b\" of count() // it's" => 'He said "a // b" of 5', "It says \"x\n// a note\ny\" of count()" => 'It says "x // a note y" of 5', "<p title='a\n// b'>x</p> count() // it's" => 'x 5', "Don't go to https://x.y/z, it's count()" => "Don't go to https://x.y/z, it's 5", "count(DEPT = //Art//) // it's" => '2', "<a href='//x.y/z'>Don't</a> count() // it's" => "Don't 5",
        "case(1 = 1, 'it\'s // many', no)" => "it's // many", "case(1 = 1, (TYPE = 'a) // b') of count(), no) end" => "(TYPE = 'a) // b') of 5 end") as $s => $w) { $g = $gap($say($s)); chk('MQ comment ' . str_replace("\n", ' / ', $s), $g === $w, $g); }
    foreach (array('quotes' => "(' ) ", 'calls' => 'case(1, "a\' (', 'comments' => "' // x\n", 'escapes' => '\\\' "b', 'calls with an odd one' => "case(1 = 1, (FY '24), no) // it's\n") as $k => $t) { $t0 = microtime(true); $g = _snippet_strip_line_comments($long($t, 20000) . '// x'); $t0 = microtime(true) - $t0; chk('MQ comment, long: ' . $k, $g !== '' && $t0 < 2, round($t0, 2) . ' s'); }
    // ...the table's rules: \' closes no text, a rule in a comment behind an odd quote mark is none, and such a mark in a rule's text
    $say2 = function ($r) use ($gap, $say) { return $gap($say($r . ' count() rows')); };
    foreach (array('format' => "format(cell, PI, PI = 'O\'Brien (a', color:red)", 'heatmap' => "heatmap(cell, 'Dean\'s (pick', ramp=warm)", 'rewrite' => "rewrite(PI, PI = 'O\'Brien', it's {val})", 'sparkline_cell' => "sparkline_cell(PI, 'Dean\'s (pick|MIX')") as $k => $s) chk("MQ rule, $k() is not printed", $say2($s) === '5 rows', $say2($s));
    $f = parse_format_rules("format(cell, PI, PI = 'O\'Brien (a', color:red) format(row, DEPT = 'Art', 'color: blue')"); chk('MQ rule, format() and the one behind it', count($f) === 2 && $f[0]['condition'] === "PI = 'O\x03\x03Brien (a'" && $f[0]['style'] === 'color:red' && $f[1]['condition'] === "DEPT = 'Art'", $J($f));
    $f = parse_heatmap_rules("heatmap(cell, 'Dean\'s (pick', ramp=warm) heatmap(cell, AMOUNT, ramp=cool)"); chk('MQ rule, heatmap() and the one behind it', count($f) === 2 && $f[0]['columns'] === array("DEAN'S (PICK") && $f[1]['columns'] === array('AMOUNT'), $J($f));
    $f = parse_rewrite_rules("rewrite(PI, PI = 'O\'Brien (a', it's {val}) rewrite(ID, 'Dr. {val}') sparkline_cell(PI, 'Dean\'s (pick|MIX') sparkline_cell(ID, MIX|AMOUNT)"); chk('MQ rule, rewrite(), sparkline_cell() and those behind them', count($f) === 4 && $f[0]['condition'] === "PI = 'O\x03\x03Brien (a'" && $f[0]['template'] === "it's {val}" && $f[1]['template'] === 'Dr. {val}' && $f[2]['_spark']['cols'] === array("Dean's (pick", 'MIX') && $f[3]['_spark']['cols'] === array('MIX', 'AMOUNT'), $J($f));
    $f = parse_format_rules("Don't\n// it's format(row, PI = 'Lee', 'color: red')\nformat(cell, AMOUNT, AMOUNT > 100, 'color: blue')"); chk('MQ rule, format() in a comment', count($f) === 1 && $f[0]['targetColumn'] === 'AMOUNT', $J($f));
    $f = parse_rewrite_rules("Don't\n// it's rewrite(PI, 'Dr. {val}')\nrewrite(ID, Awards (FY '24) {val})"); chk('MQ rule, rewrite() in a comment', count($f) === 1 && $f[0]['template'] === "Awards (FY '24) {val}", $J($f));
    $f = parse_heatmap_rules("Don't\n// it's heatmap(cell, MIX, ramp=warm)\nheatmap(cell, AMOUNT, ramp=cool)"); chk('MQ rule, heatmap() in a comment', count($f) === 1 && $f[0]['columns'] === array('AMOUNT'), $J($f));
    // (nothing is drawn here: the rows are too many for the browser's page, and the log says which columns it was to get)
    $q = sys_get_temp_dir() . '/pnb_vq_' . getmypid(); @mkdir($q); file_put_contents($q . '/worker.heartbeat', date('c')); $GLOBALS['PENUMBRA_RENDER_QUEUE_OVERRIDE'] = $q;
    $big = array_fill(0, 51, array('PI' => 'Lee', "COST (FY '24)" => '5', 'NOTE' => 'x', 'ID' => 'P')); ob_start();
    execute_email_snippet("vis(bar, PI, COST (FY '24), none, sum, 5) and count()", $big, array_keys($big[0]), 'flat', array(), array('renderCharts' => true)); $g = trim(ob_get_clean()); @unlink($q . '/worker.heartbeat'); @rmdir($q); unset($GLOBALS['PENUMBRA_RENDER_QUEUE_OVERRIDE']);
    chk('MQ odd in a chart: the browser gets its call as it is typed, and the column COST (FY \'24) with it', strpos($g, 'with the 2 column(s) the charts read') !== false, $g);
    $f = parse_format_rules("format(cell, PI, PI = 'it\'s 5\" wide', color:red)"); chk("MQ rule, a condition with both marks", count($f) === 1 && $f[0]['condition'] === "PI = 'it\x03\x03s 5\" wide'", $J($f));   // (2026-12-28, condquote) it stayed as typed, and found nothing
    preg_match('/const PENUMBRA_SNIPPET_FN_NAMES = \\[(.*?)\\];/s', file_get_contents(BUILD . '/js/main.js'), $m); preg_match_all("/'(\\w+)'/", preg_replace('~//.*~', '', isset($m[1]) ? $m[1] : ''), $n); $k = array_values(_snippet_call_opens(implode('(', $n[1]) . '('));
    chk('MQ odd: a call here is what the page takes for one', count($n[1]) > 35 && $k === $n[1] && _snippet_call_opens('(a) list(') === array(), count($n[1]) . ' names of the page, not known here: ' . implode(' ', array_diff($n[1], $k)));
    $g = $gap($say("case(1 = 1, 'x (case(1 = 1, Awards (FY '24), 0))', no) 1) y")); chk('MQ odd, in a text in quotes: what stands behind the call is left alone', substr($g, -5) === ' 1) y', $g);
    foreach (array("web(the dogs' bowl // a note\nthe cats' bowl)" => "web(the dogs' bowl \nthe cats' bowl)", "He said 'it's // many' of count()" => "He said 'it's ", "case(1 = 1, 'the dogs\\' // bowl', no) end" => 0, "case(1 = 1, (a 'b (c' d), 'x // y\nz') case(1 = 1, Awards (FY '24), 'x // y\nz')" => 0) as $s => $w) { $g = _snippet_strip_line_comments($s); chk('MQ comments of ' . strtr($s, "\n", ' '), $g === ($w === 0 ? $s : $w), strtr($g, "\n", ' ')); }
    foreach (array('format' => "format(cell, PI, PI = x (FY '24), color:red)", 'heatmap' => "heatmap(cell, Cost (FY '24), ramp=warm)", 'rewrite' => "rewrite(PI, PI = x (FY '24), new {val})") as $k => $s) { $f = "parse_{$k}_rules"; $g = $f($s . " case(1 = 1, 'a) b) c', no)"); chk("MQ odd in $k(): it ends where it does alone", count($g) === 1 && $g === $f($s), $J($g)); }
    foreach (array("a (b, 'c, d" => array("a (b, 'c, d"), "a) 'b (c', d" => array("a) 'b (c', d"), "1 = 1, 'it\\'s (a, b', 5\" pipe" => array('1 = 1', "it's (a, b", '5" pipe'), "1 = 1, it's 'a, b" => array('1 = 1', "it's 'a", 'b'), "a, b) 'c, d" => array('a', "b) 'c, d"), "{Sponsors' share, net}, (FY '24), 'x, y'" => array("{Sponsors' share, net}", "(FY '24)", 'x, y'), "1 = 1, (the '24 list), the dogs' bowl" => array('1 = 1', "(the '24 list)", "the dogs' bowl"), "1 = 1, \x02:( \", '\x02 (FY '24), no" => array('1 = 1', "\x02:( \", '\x02 (FY '24)", 'no')) as $s => $w) { try { $f = parse_format_args($s); } catch (\Throwable $e) { $f = $e->getMessage(); } chk('MQ odd, the arguments ' . str_replace("\x02", '|', $s), $f === $w, $J($f)); }
    foreach (array("format(cell, the dean's (a) list, x) end" => ' end', "format('the dean's 1) list') end" => ' end', "format(<a title='C:\\'>a</a> 'b') end" => ' end', "format(it's 'a) end" => ' end', "format('a) C:\\') end" => ' end', 'format(a (b) end' => 'no end') as $s => $w) { $i = _snippet_call_end($s, strpos($s, '('), true); $g = $i === -1 ? 'no end' : substr($s, $i + 1); chk('MQ rule, the end of ' . $s, $g === $w, $g); }
    $s = str_repeat('x', 30000); $g = _snippet_condition_quotes(array("PI = 'O\\'Brien $s' or PI = '$s'", 'color:red')); chk('MQ rule, a condition with a text of 30,000 characters', $g === array("PI = 'O\x03\x03Brien $s' or PI = '$s'", 'color:red'), substr($J($g), 0, 60));
    // ...and the list the page is held to (p_aside.js QTL, textboth), as a mail prints it
    preg_match('~var QTL = (\[.*?\n?\]);\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $head = ''; $n = 0;
    foreach (json_decode($m[1] ?? '', true) ?: array() as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $g = $gap($say($x[0])); $w = str_replace('%n', '5', $w); $n++; chk('MQ both, ' . $head . ': ' . str_replace("\n", ' / ', $x[0]), $g === $w, $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    // (2026-12-27, condquote) ...and the conditions with \' in them (p_aside.js CQ, textcond), over the list's own rows
    preg_match('~var CQ = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $CQ = json_decode($m[1] ?? '', true) ?: array('rows' => array(), 'texts' => array()); $head = ''; $cn = 0;   // ($n goes on counting MQ both)
    foreach ($CQ['texts'] as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $g = $gap(html_entity_decode(execute_email_snippet($x[0], $CQ['rows'], array_keys($CQ['rows'][0]), 'flat'), ENT_QUOTES, 'UTF-8')); $cn++; chk('MQ cond, ' . $head . ': ' . $x[0], $g === $w, $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    chk('MQ cond, all', $cn > 90, $cn . ' prints');
    // (2026-12-28, linknum) ...a number that somebody typed in string() stays as typed (p_aside.js LN, textlinks); and what a call over many rows prints (LNF) is what it prints in there
    preg_match('~var LN = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $LN = json_decode($m[1] ?? '', true) ?: array('rows' => array(), 'texts' => array()); $head = ''; $cn = 0;
    foreach ($LN['texts'] as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $h = execute_email_snippet($x[0], $LN['rows'], array_keys($LN['rows'][0]), 'flat'); $g = $gap(html_entity_decode($h, ENT_QUOTES, 'UTF-8')); $w = str_replace('%y', date('Y'), $w); $cn++;
        chk('MQ number, ' . $head . ': ' . $x[0], $g === $w && !preg_match('/\xEF\xB7[\x90\x91]/', $h), $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    preg_match('~var LNF = (\[.*?\]);\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $many = array(); for ($i = 1; $i <= 1200; $i++) $many[] = array('ID' => (string)$i, 'AMT' => '$' . (1000 + $i) . '.55', 'DAY' => '2025-07-0' . (1 + $i % 9));
    foreach (json_decode($m[1] ?? '', true) ?: array() as $f) {
        if (preg_match('/^(?:lookup|mode|date_diff|data)\(/', $f)) continue;
        $g = array(); foreach (array('%s', 'string(concat, %s)', "string(concat, 'So ', %s)", "string(concat, '%s')", "case(1 = 1, string(concat, %s), x)") as $t) $g[] = preg_replace('/^So /', '', $gap(html_entity_decode(execute_email_snippet(str_replace('%s', $f, $t), $many, array('ID', 'AMT', 'DAY'), 'flat'), ENT_QUOTES, 'UTF-8')));
        $cn++; chk('MQ number, in string() as alone: ' . $f, $g[0] !== '' && count(array_unique($g)) === 1, $J(array_unique($g)));
    }
    foreach (array("\u{FDD0}<b>1234</b> x", "<b>1\u{FDD1}234</b> x", '<b>1500</b>') as $v) foreach (array('data(search)', 'string(uppercase, data(prompt1))', 'case(1 = 1, string(concat, data(search), 2025), x)', "case(1 = 1, date_diff('2000-01-01', '2026-01-01', data(prompt1)), x)") as $t) {   // a value from outside is known by how it was written: its tag does not get through
        $h = execute_email_snippet($t, $LN['rows'], array_keys($LN['rows'][0]), 'flat', array($v), array('searchFilter' => $v)); $cn++; chk('MQ number, from outside: ' . $t . ' of ' . rawurlencode($v), !preg_match('/<b>/i', $h) && preg_match('/&lt;b&gt;/i', $h), rawurlencode($h));
    }
    // a prompt may have a name that begins with a word of data(): last-fy
    foreach (array("string(concat, data(last-fy), ' in 2025')" => '2025 in 2025', "case(1 = 1, data(last-b), x)" => '&lt;b&gt;1500&lt;/b&gt;') as $t => $w) { $h = $gap(execute_email_snippet($t, $LN['rows'], array_keys($LN['rows'][0]), 'flat', array('last-fy' => '2025', 'last-b' => '<b>1500</b>'))); $cn++; chk('MQ number, a prompt by its name: ' . $t, $h === $w, $h); }
    $h = $gap(execute_email_snippet("string(concat, data(count), ' in 2025')", $many, array('ID', 'AMT', 'DAY'), 'flat')); chk('MQ number, what data() counted, in string()', $h === '1,200 in 2025', $h);
    $h = $gap(execute_email_snippet("string(concat, lookup(REF, WHO = Lee), ' in 2025')", $LN['rows'], array_keys($LN['rows'][0]), 'flat')); chk('MQ number, a cell with the character of a mark', $h === '1234 b in 2025', $h);
    chk('MQ number, all', $cn >= 103, $cn . ' prints');
    // (2026-12-28, lastquote) ...and what another call takes of lookup() and mode() (p_aside.js LQ, textanswers): a cell's text, not the page's codes in it. A tag made of a cell would be gone here
    preg_match('~var LQ = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $LQ = json_decode($m[1] ?? '', true) ?: array('rows' => array(array()), 'texts' => array()); $head = ''; $cn = 0;
    foreach (array_merge($LQ['texts'], $LQ['asked'] ?? array()) as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $g = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(execute_email_snippet($x[0], $LQ['rows'], array_keys($LQ['rows'][0]), 'flat', $LQ['answers'] ?? array())), ENT_QUOTES, 'UTF-8'))); $cn++; chk('MQ answer, ' . $head . ': ' . $x[0], $g === $w, $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    chk('MQ answer, all', $cn > 105, $cn . ' prints');
    // (2026-12-29, strcode) ...and string() on the text that a person sees of a cell (p_aside.js SOC, textstrings). SOA: in a tag's attribute, where the tag must have that one attribute whatever the cell holds
    preg_match('~var SOC = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $SOC = json_decode($m[1] ?? '', true) ?: array('rows' => array(array()), 'texts' => array()); $head = ''; $cn = 0;
    foreach (array_merge($SOC['texts'], $SOC['asked'] ?? array()) as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $g = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(execute_email_snippet($x[0], $SOC['rows'], array_keys($SOC['rows'][0]), 'flat', $SOC['answers'] ?? array())), ENT_QUOTES, 'UTF-8'))); $cn++; chk('MQ string, ' . $head . ': ' . $x[0], $g === $w, $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    preg_match('~var SOA = (\[.*?\]);\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m);
    foreach (json_decode($m[1] ?? '', true) ?: array() as $x) {
        $h = execute_email_snippet($x[0], $SOC['rows'], array_keys($SOC['rows'][0]), 'flat', $SOC['answers'] ?? array()); $ok = preg_match('~<i title=(["\'])((?:(?!\1).)*)\1>z</i>~s', $h, $m2) && !preg_match('/\x02|\xEF\xB7[\x90-\xAF]/', $h); $cn++;
        chk('MQ string, in an attribute: ' . $x[0], $ok && (count($x) === 1 || html_entity_decode($m2[2], ENT_QUOTES | ENT_HTML5, 'UTF-8') === $x[1]), $h);
    }
    // SOR: ...the print itself, sign for sign
    preg_match('~var SOR = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $SOR = json_decode($m[1] ?? '', true) ?: array('more' => array(), 'texts' => array()); $head = '';
    $more = $SOC['rows']; foreach ($SOR['more'] as $r) $more[] = array_merge(array_fill_keys(array_keys($SOC['rows'][0]), ''), array('N' => $r[0], 'T' => $r[1], 'PI' => 'x' . $r[0], 'ST' => 'q'));
    foreach ($SOR['texts'] as $x) {
        if (count($x) === 1) { $head = $x[0]; continue; }
        $w = is_string($x[1]) ? $x[1] : null; if ($w === null) foreach ($x[1] as $k => $v) if (strpos($k, 'c') !== false) $w = $v;
        if ($w === null) continue;
        $g = preg_replace('~^<div style="font-size: 12px; color: inherit; line-height: 1\.6; font-weight: bold;">(.*)</div>$~s', '$1', execute_email_snippet($x[0], $more, array_keys($more[0]), 'flat', array())); $cn++; chk('MQ string, ' . $head . ': ' . $x[0], $g === $w, $g . ($g === $w ? '' : ' wanted ' . $w));
    }
    // (2026-12-30) ...and what stands beside such an answer in a condition is read as it is without it: [part, what it is on the first row], in four places. Then [text, print]
    $rows = array(array('N' => '0', 'PI' => 'O&#039;Brien', 'T' => 'R&amp;D and Ops', 'WAY' => 'Open Award', 'ST' => 'Open', 'AMT' => '$1,500.00', 'EMP' => '', 'D' => '05-JAN-2026', 'CODE' => '07030', 'ROOM' => '1e3', 'STATE' => 'OR', 'CH' => 'O&#039;Brien  ', 'CW' => 'Open Award  ', 'WORD' => 'empty', 'SIGN' => '#', 'CALL' => 'see max(AMT) now', 'END' => 'Trustees&#039;', 'Award Status' => 'Open', 'Terms and Conditions' => 'Yes', 'PI or Co-PI' => 'Smith', 'OE' => 'Ä Ö', 'BIG' => 'Or', 'A > B' => 'Yes', 'QTY' => '2500', 'OR HOURS' => '12', 'OR STATUS' => 'Booked', 'And' => 'Y', 'Either Or' => 'Both', 'TERM' => 'Smith or Lee', 'AWARD NO' => '504321', 'TS' => '05-JAN-26 10.30.00.000000 AM', 'MON' => 'Jan 2026', 'ROOM NE WING' => '7', 'FILE CONTAINS PHI' => 'Yes', 'Dean\'s Office' => 'CALS', 'A/R' => '1200', 'F&A (%)' => '52', '> 90 Days' => '300', 'Salary and Fringe' => '13', 'Salary and Fringe and Travel' => '17', 'YR' => '2026'), array('N' => '1', 'PI' => 'Smith', 'T' => 'Plain', 'WAY' => 'Closed', 'ST' => 'Closed', 'AMT' => '$20.00', 'EMP' => 'x', 'D' => '10-DEC-2025', 'CODE' => '5', 'ROOM' => '12', 'STATE' => 'CA', 'CH' => 'Lee', 'CW' => 'x', 'WORD' => 'x', 'SIGN' => 'x', 'CALL' => 'x', 'END' => 'x', 'Award Status' => 'Closed', 'Terms and Conditions' => 'No', 'PI or Co-PI' => 'Lee', 'OE' => 'x', 'BIG' => 'x', 'A > B' => 'No', 'QTY' => '7', 'OR HOURS' => '3', 'OR STATUS' => 'x', 'And' => 'x', 'Either Or' => 'x', 'TERM' => 'x', 'AWARD NO' => '2', 'TS' => '05-JAN-26 02.15.00.000000 PM', 'MON' => '01/2026', 'ROOM NE WING' => '8', 'FILE CONTAINS PHI' => 'No', 'Dean\'s Office' => 'COE', 'A/R' => '5', 'F&A (%)' => '10', '> 90 Days' => '1', 'Salary and Fringe' => '1', 'Salary and Fringe and Travel' => '2', 'YR' => '2025'));
    $parts = array(
        array('ST = \'Open\'', 1), array('ST = Closed', 0), array('{Award Status} = \'Open\'', 1),
        array('Award  Status = \'Open\'', 1), array('{\'Award Status\'} = \'Open\'', 1), array('\'Award Status\' = \'Open\'', 1),
        array('{Terms and Conditions} = \'Yes\'', 1), array('Terms and Conditions = \'Yes\'', 1), array('Terms and Conditions = \'No\'', 0),
        array('Terms  and Conditions = \'Yes\'', 1), array('PI or  Co-PI = \'Smith\'', 1), array('{PI or Co-PI} = \'Smith\'', 1),
        array('PI or Co-PI = Lee', 0), array('{A > B} = \'No\'', 0), array('Pine < ST', 0),
        array('# = 1', 1), array('EMP = empty', 1), array('D > \'10-DEC-2025\'', 1),
        array('D:fy = FY26', 1), array('D:fy = FY25', 0), array('{D:ym} = \'Jan 2026\'', 1),
        array('AMT > 1000', 1), array('CODE = 7030', 1), array('T contains \'R&D and Ops\'', 1),
        array('T contains \'x or y\'', 0), array('T eq \'R&D and Ops\'', 1), array('T contains "D and O"', 1),
        array('WAY contains \'<b>\'', 0), array('WAY contains \'(\'', 0), array('WAY contains \'=\'', 0),
        array('Lee contains x!=b', 0), array('T contains x=y', 0), array('WAY contains Open Aw', 1),
        array('T contains lookup(T, N = 0)', 1), array('PI ne lookup(PI, N = 0)', 0), array('PI eq lookup(PI, N = 0)', 1),
        array('EMP empty', 1), array('ST empty', 0), array('ST Open', 1),
        array('{Award Status} Open', 1), array('ST /pe/', 1), array('WAY /n A/', 1),
        array('> 1000', 1), array('= Open', 1), array('Open', 1),
        array('\'Open Award\'', 1), array('Nope', 0), array('count(ST = \'Nope\')', 0),
        array('lookup(EMP, N = 0)', 0), array('lookup(NOPE, N = 0)', 0), array('string(trim, lookup(EMP, N = 0))', 0),
        array('\'\'', 0), array('(AMT > 100 and < 200)', 0), array('(AMT > 100 and < 2000)', 1),
        array('(ST = \'Open\' or ST = \'x\')', 1), array('(EMP empty and ST Open)', 1), array('T = /^R&D/', 1),
        array('T != /and/', 0), array('lookup(CW, N = 0) = \'Open Award\'', 1), array('lookup(CH, N = 0) = "O\'Brien"', 1),
        array('lookup(ROOM, N = 0) = 1000', 0), array('lookup(ROOM, N = 0) > 5', 0), array('lookup(CODE, N = 0) = 7030', 1),
        array('lookup(CODE, N = 0) != 7030', 0), array('lookup(CODE, N = 0) = 07030', 1), array('lookup(EMP, N = 0) = \'\'', 1),
        array('lookup(WAY, N = 0) != \'Open Award\'', 0), array('lookup(T, N = 0) = /^R&D/', 1), array('lookup(WAY, N = 0) = /^Open/', 1),
        array('lookup(WAY, N = 0) != /^Open/', 0), array('string(trim, lookup(D, N = 0)) > \'10-DEC-2025\'', 1), array('string(trim, lookup(D, N = 0)) = \'2026-01-05\'', 1),
        array('string(trim, lookup(D, N = 0)) < \'10-DEC-2025\'', 0), array('string(trim, lookup(D, N = 0)) > TODAY-36500', 1), array('string(trim, lookup(D, N = 1)) < string(trim, lookup(D, N = 0))', 1),
        array('string(trim, lookup(D, N = 0)) > \'zz\'', 0), array('string(trim, lookup(D, N = 0)) < \'zz\'', 1), array('\'x\' > string(trim, lookup(D, N = 0))', 1),
        array('\'a\' < \'b\'', 1), array('\'x\' != \'x\'', 0), array('string(trim, lookup(STATE, N = 0)) = \'OR\'', 1),
        array('string(trim, lookup(STATE, N = 0)) != \'OR\'', 0), array('\'OR\' = string(trim, lookup(STATE, N = 0))', 1), array('string(lowercase, lookup(STATE, N = 0)) = or', 1),
        array('string(trim, lookup(WORD, N = 0)) = \'empty\'', 1), array('string(trim, lookup(WORD, N = 0)) = empty', 0), array('string(trim, lookup(SIGN, N = 0)) != \'#\'', 0),
        array('string(trim, lookup(EMP, N = 0)) = \'\'', 1), array('string(trim, lookup(EMP, N = 0))=string(trim, lookup(STATE, N = 1))', 0), array('string(trim, string(trim, lookup(EMP, N = 0))) = \'1500\'', 0),
        array('string(trim, lookup(ST, N = 0)) eq \'Open\'', 1), array('string(trim, lookup(ST, N = 0)) == \'Open\'', 1), array('string(trim, lookup(PI, N = 0)) == "O\'Brien"', 1),
        array('string(trim, lookup(PI, N = 0)) <> "O\'Brien"', 0), array('string(trim, lookup(BIG, N = 0)) = \'or\'', 1), array('string(trim, lookup(EMP, N = 0)) != \'x\'', 1),
        array('T contains string(trim, lookup(T, N = 0))', 1), array('T ne string(trim, lookup(T, N = 0))', 0), array('WAY eq string(trim, lookup(WAY, N = 0))', 1),
        array('string(trim, lookup(WAY, N = 0)) contains \'award\'', 1), array('string(trim, lookup(WAY, N = 0)) CONTAINS award', 1), array('string(trim, lookup(WAY, N = 0)) contains \'x\'', 0),
        array('"O\'Brien and Co" contains string(trim, lookup(PI, N = 0))', 1), array('string(trim, lookup(PI, N = 0)) ne "O\'Brien"', 0), array('string(trim, lookup(PI, N = 0)) contains /^O/', 1),
        array('string(trim, lookup(PI, N = 0)) contains /^S/', 0), array('string(trim, lookup(WAY, N = 0)) eq /^O/', 1), array('string(trim, lookup(WAY, N = 0)) eq /^S/', 0),
        array('string(trim, lookup(WAY, N = 0)) ne /^O/', 0), array('string(trim, lookup(WAY, N = 0)) ne /^S/', 1), array('string(trim, lookup(WORD, N = 0)) contains empty', 1),
        array('string(trim, lookup(PI, N = 0)) contains empty', 0), array('string(trim, lookup(WORD, N = 0)) eq empty', 0), array('T \'x or y\'', 0),
        array('T \'D and O\'', 1), array('Award Status \'Op or y\'', 0), array('{Award Status} \'x or Open\'', 0),
        array('T /x or y/', 0), array('T /D and/', 1), array('{T} /D and O/', 1),
        array('Terms and Conditions \'No or y\'', 0), array('Terms and Conditions \'x and Yes\'', 0), array('ST Open or Terms and Conditions \'x and y\'', 1),
        array('string(trim, lookup(T, N = 0)) contains \'x or y\'', 0), array('string(trim, lookup(T, N = 0)) contains \'D and O\'', 1), array('lookup(QTY, N = 0) = 1000-3000', 1),
        array('lookup(QTY, N = 0) != 1000-3000', 0), array('lookup(QTY, N = 0) = \'1-9, 2500\'', 1), array('lookup(QTY, N = 0) != \'1-9, 25\'', 1),
        array('lookup(AMT, N = 0) = 1000-3000', 1), array('lookup(OE, N = 0) = \'A O\'', 1), array('lookup(OE, N = 0) = A O', 0),
        array('lookup(OE, N = 0) != \'A O\'', 1), array('lookup(WAY, N = 0) = \'Open-Award\'', 1), array('lookup(WAY, N = 0) != \'Open-Award\'', 1),
        array('lookup(PI, N = 0) = OBrien', 0), array('lookup(T, N = 0) = \'RD and Ops\'', 0), array('lookup(CODE, N = 0) != 7031', 1),
        array('Lee != lee', 0), array('Lée = Lee', 1), array('Lée != Lee', 0),
        array('\'Lee\' != \'lee\'', 0), array('\'07\' = 7', 0), array('07 = 7', 1),
        array('07 != 7', 0), array('\'1500\' = 1-2000', 0), array('1500 = 1-2000', 1),
        array('\'Open-Award\' = lookup(WAY, N = 0)', 1), array('Open Awärd = \'Open Award\'', 0), array('lookup(EMP, N = 0) = \'{ST}\'', 0),
        array('lookup(D, N = 0) = 01/05/2026', 0), array('lookup(D, N = 0) != \'05-JAN-2026\'', 0), array('lookup(WAY, N = 0) = \'/Open/\'', 0),
        array('lookup(WORD, N = 0) = \'empty\'', 1), array('string(trim, lookup(WAY, N = 0)) = \'Open-Award\'', 0), array('string(trim, lookup(OE, N = 0)) = \'A O\'', 0),
        array('OR HOURS > 50', 0), array('OR HOURS > 5', 1), array('OR STATUS = \'Booked\'', 1),
        array('OR STATUS \'Book or x\'', 0), array('(OR HOURS > 50 or ST = \'x\')', 0), array('(ST = \'x\' or OR HOURS > 5)', 1),
        array('And = \'Y\'', 1), array('And = \'N\'', 0), array('Either Or = \'Both\'', 1),
        array('Either Or != \'Both\'', 0), array('Either Or = \'Open\'', 0), array('STATE = OR', 1),
        array('TERM = //Smith or Lee//', 1), array('TERM = //Smith or//', 0), array('TERM //Lee or Kim//', 0),
        array('ST = //x or/y//', 0), array('EMP != lookup(EMP, N = 0)', 0), array('EMP = lookup(EMP, N = 0)', 1),
        array('EMP != string(trim, lookup(EMP, N = 0))', 0), array('ST != lookup(EMP, N = 0)', 1), array('ST = lookup(EMP, N = 0)', 0),
        array('EMP != case(1 = 2, x)', 0), array('EMP = case(1 = 2, x)', 1), array('ST != case(1 = 2, x)', 1),
        array('lookup(EMP, N = 0) = \' \'', 1), array('lookup(ST, N = 0) = \'Open \'', 1), array('count() = \'1-10\'', 1),
        array('string(trim, lookup(PI, N = 0)) gt \'A\'', 1), array('string(trim, lookup(PI, N = 0)) lt \'A\'', 0), array('string(trim, lookup(PI, N = 0)) eq "O\'Brien"', 1),
        array('string(trim, lookup(PI, N = 0)) ne \'x\'', 1), array('string(trim, lookup(PI, N = 0)) lt \'Z\'', 1), array('\'Award Status\' = string(replace, lookup(WAY, N = 0), \'Open Award\', \'Award Status\')', 1),
        array('string(trim, lookup(WAY, N = 0)) = \'Award Status\'', 0), array('\'WAY\' = string(trim, lookup(WAY, N = 0))', 0), array('\'WAY\' contains string(trim, lookup(WAY, N = 0))', 1),
        array('"PI" eq string(trim, lookup(PI, N = 0))', 1), array('\'Award Status\' contains string(trim, lookup(WAY, N = 0))', 0), array('lookup(TS, N = 0) = lookup(TS, N = 1)', 0),
        array('lookup(TS, N = 0) != lookup(TS, N = 1)', 1), array('lookup(TS, N = 0) = lookup(TS, N = 0)', 1), array('lookup(TS, N = 0) >= lookup(TS, N = 1)', 0),
        array('lookup(D, N = 0) = 2026', 0), array('lookup(D, N = 0) = \'2026\'', 0), array('lookup(D, N = 0) != 2026', 1),
        array('lookup(D, N = 0) = lookup(MON, N = 0)', 0), array('max(D) = 2026', 0), array('now(\'DD-MMM-YYYY\') != \'2026\'', 1),
        array('lookup(D, N = 0) > \'10-DEC-2025\'', 1), array('lookup(D, N = 0) < \'10-DEC-2025\'', 0), array('lookup(D, N = 0) >= \'2026-01-05\'', 1),
        array('lookup(D, N = 0) > \'2026-01-05\'', 0), array('lookup(D, N = 0) < TODAY', 1), array('\'05-JAN-2026\' = 2026', 0),
        array('05-JAN-2026 = 2026', 1), array('now(\'YYYY-MM-DD\') > \'2026-01-01\'', 1), array('lookup(D, N = 0) = \'05 JAN 2026\'', 1),
        array('lookup(D, N = 0) = 05 JAN 2026', 1), array('lookup(D, N = 0) = \'05-JAN-2026 \'', 1), array('lookup(D, N = 0) = \'06 JAN 2026\'', 0),
        array('lookup(TS, N = 0) >= lookup(TS, N = 0)', 1), array('lookup(TS, N = 0) <= lookup(TS, N = 0)', 1), array('lookup(TS, N = 0) > lookup(TS, N = 0)', 0),
        array('lookup(D, N = 0) < lookup(D, N = 0)', 0), array('lookup(YR, N = 0) = \'01-JAN-2026\'', 1), array('lookup(YR, N = 0) != \'01-JAN-2026\'', 0),
        array('lookup(YR, N = 0) = \'05-JAN-2026\'', 0), array('\'2026\' = \'01-JAN-2026\'', 0), array('\'2026\' != \'01-JAN-2026\'', 1),
        array('lookup(YR, N = 0) <= \'05-JAN-2026\'', 1), array('Salary and Fringe and Travel = 17', 1), array('Salary and Fringe and Travel > 14', 1),
        array('Salary and Fringe and Travel = 13', 0), array('Salary and Fringe = 13', 1), array('Salary and Fringe = 17', 0),
        array('string(trim, lookup(PI, N = 1)) = \'/Smi/\'', 1), array('string(trim, lookup(PI, N = 1)) != \'/Smi/\'', 0), array('string(trim, lookup(PI, N = 1)) = \'//Smith//\'', 1),
        array('string(trim, lookup(PI, N = 1)) = "/^S.+h$/"', 1), array('string(trim, lookup(PI, N = 1)) = \'/Bri/\'', 0), array('lookup(PI, N = 1) = \'/Smi/\'', 1),
        array('lookup(PI, N = 1) = \'/Bri/\'', 0), array('ROOM NE WING = string(trim, lookup(WAY, N = 0))', 0), array('ROOM NE WING != string(trim, lookup(WAY, N = 0))', 1),
        array('ROOM NE WING = 7', 1), array('ROOM NE WING != 7', 0), array('FILE CONTAINS PHI = string(trim, lookup(WAY, N = 0))', 0),
        array('FILE CONTAINS PHI != string(trim, lookup(WAY, N = 0))', 1), array('FILE CONTAINS PHI = \'Yes\'', 1), array('FILE CONTAINS PHI = \'No\'', 0),
        array('Dean\'s Office \'CALS\'', 1), array('Dean\'s Office \'q or r\'', 0), array('Dean\'s Office = \'q or r\'', 0),
        array('Dean\'s Office != \'q or r\'', 1), array('A/R \'x or y\'', 0), array('F&A (%) \'x or y\'', 0),
        array('> 90 Days \'x or y\'', 0), array('"TERM" \'Smith or Lee\'', 1), array('"TERM" \'Smith or Kim\'', 0),
        array('"TERM" /Smith or Lee/', 1), array('\'TERM\' /Smith or Kim/', 0), array('"TERM" //Smith or Lee//', 1));
    $texts = array(
        array('case(AMT > 100 and < 200 and string(trim, lookup(PI, N = 0)) != \'x\', yes, no)', 'no'), array('case(string(trim, lookup(PI, N = 0)) != \'x\' and AMT > 100 and < 2000, yes, no)', 'yes'), array('case(string(trim, lookup(PI, N = 0)) != \'x\' and ST != \'x\' and != \'Open\', yes, no)', 'no'),
        array('case(string(trim, lookup(PI, N = 0)) = \'x\' or ST = \'x\' or \'Open\', yes, no)', 'yes'), array('case(ST = \'\' and T != /x/ and string(trim, lookup(PI, N = 0)) = "O\'Brien", yes, no)', 'no'), array('case(\'q or r\' and T \'Ops\' and string(trim, lookup(PI, N = 0)) != \'x\', yes, no)', 'no'),
        array('case(lookup(NOPE, N = 0) or string(trim, lookup(PI, N = 0)) = "O\'Brien", yes, no)', 'yes'), array('case("O\'Brien" = string(trim, lookup(PI, N = 0)) or lookup(NOPE, N = 0), yes, no)', 'yes'), array('case("O\'Brien" = string(trim, lookup(PI, N = 0)) and lookup(NOPE, N = 0), yes, no)', 'no'),
        array('case(string(trim, lookup(PI, N = 0)) = lookup(NOPE, N = 0) or string(trim, lookup(WAY, N = 0)) = \'Open Award\', yes, no)', 'yes'), array('case(T contains string(trim, lookup(T, N = 0)), yes, no)', 'yes'), array('case(string(trim, lookup(WAY, N = 0)) contains \'x\', yes, no)', 'no'),
        array('case(string(trim, lookup(STATE, N = 0)) = \'OR\', yes, no)', 'yes'), array('case(string(trim, lookup(WORD, N = 0)) != \'empty\', yes, no)', 'no'), array('case(string(trim, lookup(OE, N = 0)) != \'Ä Ö\' and count() > 1, yes, no)', 'no'),
        array('case(string(trim, lookup(BIG, N = 0)) != \'x\' and count() > 1, yes, no)', 'yes'), array('case(count() > 1, Award #string(concat, max(AWARD NO), \' (\', lookup(ST, N = 0), \')\'), none)', 'Award #504321 (Open)'), array('case(count() > 1, Awards/string(concat, max(AWARD NO), \', \', lookup(ST, N = 1)), none)', 'Awards/504321, Closed'),
        array('case(count() > 1, calc(count() * 1000)string(concat, \'K (\', lookup(ST, N = 0), \')\'), none)', '2000K (Open)'), array('case(1 = 1, string(concat, \' By \', lookup(ST, N = 0), \', Ann\'), no)', 'By Open, Ann'), array('case(1 = 1,string(concat, lookup(QTY, N = 0), \', x\')', 'case(1 = 1,2500, x'),
        array('lookup(CODE, N = 0) calc(5000 + 1) rows, string(trim, lookup(END, N = 0))lookup(CODE, N = 0)', '07030 5,001 rows, Trustees&#039;07030'), array('fixed(5, 2)% of calc(5000 + 1) in string(concat, \'all\', \'&nbsp;\')fixed(1234.5, 2)', '5.00% of 5,001 in all&nbsp;1,234.50'), array('case(1 = 1, fixed(1, 2) calc(5000 + 1) string(concat, \'x\', \'&nbsp;\')fixed(5, 2), no)', '1.00 5,001 x&nbsp;5.00'),
        array('case(1 = 2, lookup(CALL, N = 0), string(concat, lookup(PI, N = 0), \', Ann\'))', 'O&#039;Brien, Ann'), array('case(lookup(CALL, N = 0) != \'x\', max(AMT, ST = lookup(ST, N = 0)), no)', '$1,500.00'));
    foreach ($parts as $p) foreach (array('string(trim, lookup(PI, N = 0)) != \'x\' and %s', '%s and string(trim, lookup(PI, N = 0)) != \'x\'', 'string(trim, lookup(WAY, N = 0)) = \'x\' or %s', '%s or string(trim, lookup(PI, N = 0)) = \'x\'') as $f) $texts[] = array('case(' . str_replace('%s', $p[0], $f) . ', yes, no)', $p[1] ? 'yes' : 'no');
    foreach ($texts as $x) {
        $g = preg_replace('~^<div style="font-size: 12px; color: inherit; line-height: 1\.6; font-weight: bold;">(.*)</div>$~s', '$1', execute_email_snippet($x[0], $rows, array_keys($rows[0]), 'flat', array())); $cn++; chk('MQ string, beside: ' . $x[0], trim($g) === $x[1], $g . ' wanted ' . $x[1]);
    }
    chk('MQ string, all', $cn > 700, $cn . ' prints');
    $t0 = microtime(true); $cn = 0; foreach (array("'O\\'Brien' and ", "\\'", "'a\\' ", "O'B", '"\\"', "/x' ", '{a ', "//a' ", '//=', "'=", " 'a'or ") as $x) $cn += strlen(_snippet_condition_text("PI = 'O\\'Brien' " . str_repeat($x, (int)ceil(100000 / strlen($x))))) > 80000 ? 1 : 0;
    foreach (array(str_repeat("\\'a", 27), str_repeat(" 'a", 1200), str_repeat('\\"a b" ', 800)) as $x) $cn += strlen(_snippet_condition_text("A = '" . $x)) > 0 ? 1 : 0;
    $cn += strlen(_snippet_condition_text("PI = 'O\\'Brien' and A = 'C:\\' and" . str_repeat(' ', 100000))) > 100000 ? 0 : 1; $ms = (microtime(true) - $t0) * 1000; chk('MQ cond, long texts at once', $cn === 14 && $ms < 3000, $cn . ' texts, ' . round($ms) . ' ms');   // 0.2 s; 8 s without the limits in its pattern
    // ...a rule of the table with such a value; and a skip condition, whose reader has rules of its own (t_ints.php SK marks)
    foreach (array("format(cell, ITEM, ITEM = '5\" of O\\'Brien', 'color: red') format(cell, WHO, WHO = 'O\\'Brien', 'color: red') format(cell, FY, FY = \\'24 or WHO = 'O\\'Brien', 'color: red')", "format(cell, ST, WHO contains Smith', 'color: red')") as $k => $t) {
        $f = prepare_format_rules(parse_format_rules($t), array_keys($CQ['rows'][0]), $CQ['rows'], 'theme-default'); $g = array();
        foreach ($CQ['rows'] as $i => $r) { $x = evaluate_row_formatting($r, $i, $f['row'], $f['cell']); $g[] = implode('+', array_keys($x['cell'] ?? $x['cells'] ?? array())); }
        chk($k ? "MQ cond, format() with a mark at the end of a bare value, dropped as ever" : "MQ cond, format() with both marks, one with \\', and a year", $g === ($k ? array('', 'ST', '', '', 'ST', '', '') : array('WHO+FY', 'ITEM', 'WHO+FY', 'FY', '', 'WHO+FY', '')), $J($g));
    }
    $rr = array(array("FY '24" => '1', 'WHO' => 'O&#039;Brien'), array("FY '24" => '2', 'WHO' => 'Smith')); $g = array();
    foreach (array("FY '24, WHO = 'O\\'Brien'", "'FY \\'24', WHO = 'O\\'Brien'", "\"FY '24\", WHO = O'Brien", "FY '24, WHO = Smith", "FY '24", "WHO, {FY '24} = 2", "WHO, FY \\'24 = 2", "WHO, 'FY \\'24' = 2") as $t) {
        $f = prepare_format_rules(parse_format_rules("format(cell, $t, color: red)"), array_keys($rr[0]), $rr, 'theme-default', $rr); $x = '';
        foreach ($rr as $i => $r) { $e = evaluate_row_formatting($r, $i, $f['row'], $f['cell']); $x .= count($e['cell'] ?? $e['cells'] ?? array()); } $g[] = $x;
    }
    chk("MQ cond, format() of a column with a mark in its name, and by one", $g === array('10', '10', '10', '01', '11', '01', '01', '01'), $J($g));
    $g = array(); foreach (array("count(WHO = 'O\\'Brien') = 0", "count(WHO = \"O'Brien\") = 0", "count(WHO = 'Smith') = 2") as $c) $g[] = evaluate_custom_condition($c, $CQ['rows'], array_keys($CQ['rows'][0]), 'standard');
    chk("MQ cond, a skip condition with a \\ in it is answered as the one without", $g === array(false, false, true), $J($g));   // (2026-12-28, lastquote) no answer before
    // ...a call in a table rule's condition (p_aside.js RQ, textrules), over the rows that page has
    preg_match('~var RQ = (\\{.*?\\});\\r?\\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $RQ = json_decode($m[1] ?? '', true) ?: array(); $rn = 0; $rr = array(); $av = array('O&#039;Brien', '5&quot; pipe', '5&quot; of O&#039;Brien', 'Dogs&#039; bowl', 'Smith', 'Dean&#039;s Office');
    for ($i = 0; $i < 36; $i++) $rr[] = array('TITLE' => $av[$i % 6], 'STATUS' => $i % 2 ? 'Open' : 'Closed', 'AMOUNT' => (string)$i, 'TOWN' => $i % 3 ? 'New York' : 'Rome', 'SHARE \'24' => (string)($i % 6));
    foreach ($RQ as $w => $l) foreach ($l as $c) { $f = prepare_format_rules(parse_format_rules('format(cell, TITLE, ' . $c . ', color: red)'), array_keys($rr[0]), $rr, 'theme-default', $rr); $rn++; chk('MQ rule ' . ($w === 'yes' ? 'holds: ' : 'does not hold: ') . $c, !empty($f['cell']) === ($w === 'yes'), $J($f['cell'])); }
    chk('MQ rule, all', $rn > 25, $rn . ' rules');
    $g = array(); foreach (array("sum('FY \\'24') = 3", "sum('FY \\'24', WHO = Smith) = 2", "sum(\"'FY '24'\") = 3", "sum(FY '24, WHO = Smith) = 2") as $c) { $rr2 = array(array("FY '24" => '1', 'WHO' => 'O&#039;Brien'), array("FY '24" => '2', 'WHO' => 'Smith')); $f = prepare_format_rules(parse_format_rules("format(cell, WHO, $c, color: red)"), array_keys($rr2[0]), $rr2, 'theme-default', $rr2); $g[] = !empty($f['cell']); }
    chk('MQ rule, a sum of a column with a year in its name', $g === array(true, true, true, true), $J($g));
    $g = array(); foreach (array("sum('DEAN\\'S SHARE') = 28", "sum('DEAN\\'S SHARE', WHO = Smith) = 8", "sum(DEAN'S SHARE, WHO = 'O\\'Brien') = 9", 'count(ITEM contains Smith", all) = 1') as $c) { $f = prepare_format_rules(parse_format_rules("format(cell, ST, $c, color: red)"), array_keys($CQ['rows'][0]), $CQ['rows'], 'theme-default', $CQ['rows']); $g[] = !empty($f['cell']); }
    chk('MQ rule, a column with a mark in its name, and a mark at the end of a bare value, dropped as ever', $g === array(true, true, true, true), $J($g));
    // ...which compares a nested table's column, or a journal column: the quotes round it all are no part of a text to look for
    t_store(array('step' => array('P-1' => 'Call', 'P-3' => 'Call', 'P-4' => 'Send'))); $r = t_run($ROWS, t_state(array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step')))); $g = array();
    foreach (array('count("PT_ID = 1") = 1', 'count("Next step = Call") = 2', 'count("Notes = x") = 0') as $c) { $f = prepare_format_rules(parse_format_rules("format(cell, DEPT, $c, color: red)"), array_keys($ROWS[0]), $r['rawData'], 'theme-default', $r['rawData']); $g[] = !empty($f['cell']); }
    t_store(array()); t_run($ROWS, array()); chk("MQ rule, by a nested column's name and a journal column's", $g === array(true, true, true), $J($g));
    $css = penumbra_cards_page_style(array('reportSnippet' => "Don't\n// it's <style>.a{color:red}</style>\n<style>.b{color:blue}</style> count()", 'reportSubtitle' => "x // <style>.c{color:red}</style>"));
    chk('MQ comment: a tile mail reads no <style> in one', trim($css) === '.b{color:blue}', str_replace("\n", ' / ', trim($css)));
    chk('MQ both, all', $n > 38, $n . ' prints');
    // ...and the functions behind them: the list t_quote.py holds the page's to
    preg_match('~var BOTH = (\{.*?\n?\});\r?\n~s', (string)file_get_contents(__DIR__ . '/t_quote.py'), $m); $n = 0;
    $how = array('use' => function ($x) { return implode(' | ', _snippet_call_args($x[0], $x[1])); }, 'ends' => function ($x) { $i = _snippet_call_end($x[0], strpos($x[0], '('), true); return $i === -1 ? 'no end' : (string)substr($x[0], $i + 1); },
        'ends_rule' => function ($x) { $i = _snippet_call_end($x[0], strpos($x[0], '(')); return $i === -1 ? 'no end' : (string)substr($x[0], $i + 1); },
        'odd' => function ($x) { $m = _snippet_odd_quotes($x[0]); return $m === $x[0] ? 0 : str_replace(array("\x03\x03", "\x04\x04"), array('’', '”'), $m); }, 'args' => function ($x) { return implode(' | ', parse_format_args($x[0])); },
        'cond' => function ($x) { $r = _snippet_condition_text($x[0]); return $r === $x[0] ? 0 : (_snippet_condition_text($r) !== $r ? 'again: ' . _snippet_condition_text($r) : str_replace(array("\x03\x03", "\x04\x04"), array('’', '”'), $r)); },
        'ruletext' => function ($x) { $c = array('TITLE', 'STATUS', 'NE REGION', 'TITLE > 65'); $r = _snippet_rule_text($x[0], array(array_fill_keys($c, 'x')), $c, count($x) > 2 ? '"' : ''); return $r === $x[0] ? 0 : str_replace(array("\x03\x03", "\x04\x04"), array('’', '”'), $r); },
        'notes' => function ($x) { $r = _snippet_strip_line_comments($x[0], true); return $r === $x[0] ? 0 : $r; });
    foreach (json_decode($m[1] ?? '', true) ?: array() as $k => $l) if (isset($how[$k])) foreach ($l as $x) { $g = $how[$k]($x); $n++; chk("MQ list, $k: " . str_replace("\n", ' / ', implode(' ', array_slice($x, 0, -1))), $g === end($x), $g . ($g === end($x) ? '' : ' wanted ' . end($x))); }
    chk('MQ list, all', $n > 30, $n . ' texts');
    // ...and the marks two texts deep: a \\' between two \' stands in the text they make, but only where that one is closed
    foreach (array("'a \\'b \\\\'c\\\\' d\\' e'" => '9 13', "'say \\'C:\\\\'x\\', no" => '11', "'say \\'C:\\\\', no" => '', "'a \\'b \\\\'c\\\\' d' e\\'" => '', "dogs\\' 'b \\\\'c\\\\' d\\' e'" => '', "'a \\\\'b\\\\' c'" => '') as $s => $w) { $g = function_exists('_snippet_inner_marks') ? implode(' ', array_keys(_snippet_inner_marks($s))) : 'no such function'; chk('MQ marks two deep in ' . $s, $g === $w, $g); }
    $R2 = $R; foreach ($R2 as $i => $x) $R2[$i]['NOTE'] = $i ? '' : $long("The dean's (first) note. ", 20000);
    $g = strip_tags(execute_email_snippet("case(mode(NOTE) != empty, 'there', 'none') of count(NOTE != empty)", $R2, array_merge($C, array('NOTE')), 'flat')); chk('MQ long, a cell asked for empty', trim($g) === 'there of 1', $seen($g));
    $was = ini_get('pcre.backtrack_limit'); ini_set('pcre.backtrack_limit', '40'); $g = $say('count() of case(1 = 1, ' . str_repeat('(a) b ', 60) . ', 2)'); ini_set('pcre.backtrack_limit', $was);
    chk('MQ long, too long for PCRE after all: the text as it is typed', strpos($g, 'count() of case(1 = 1, (a) b (a) b') === 0, $seen($g));
    $R3 = array($R[0]); $R3[0]['PI'] = $w = trim($long('Lee with more ', 12000)); $got = array();
    foreach (array("count(PI = '$w') = 1", "count(PI = $w) = 1", "count(\"PI = $w\") = 1", "case(count() > 0, '$w', 'none') = '$w'", "case((count() > 0), '$w', 'none') != '$w'", "mode(PI) = '$w'", "count(PI = /^$w/) = 0", "case(count() = 2, 1, count(PI = $w)) = 1") as $c) $got[] = evaluate_custom_condition($c, $R3, $C, 'standard', array());
    $got[] = _sr_condition_recipient_vars("PI = '$w' and DEPT = {OUC4D}", array('ouc4d' => '1402')) === "PI = '$w' and DEPT = '1402'"; $got[] = _sr_condition_recipient_vars("PI = /$w/ and DEPT = {OUC4D}", array('ouc4d' => '1402')) === "PI = /$w/ and DEPT = '1402'";
    chk('MQ long, in a skip condition', $got === array(true, true, true, true, false, true, false, true, true, true), $J($got));
}

// ================================================================================ rewrite(): a column's name in braces, whatever is in the name
if ($on('rewrite')) {
    $rows = array(array('ID' => 'R-1', 'PROTOCOL NO.' => '25001', 'R&D' => '$5.00', "DEAN'S PICK" => 'yes', 'PI/CO-PI' => 'O&#039;Brien', '% EFFORT' => null, 'AWARD #' => '@@HTML<a href="x">A-1</a>', 'FULL NAME' => 'Ann Lee', 'STATUS' => 'Open', 'DUE (NEW)' => '1/5/2026'),
        array('ID' => 'R-2', 'PROTOCOL NO.' => null, 'R&D' => '', "DEAN'S PICK" => 'no', 'PI/CO-PI' => 'Kim', '% EFFORT' => '10', 'AWARD #' => '', 'FULL NAME' => 'Bo Kim', 'STATUS' => 'Shut', 'DUE (NEW)' => ''));
    _snippet_journal_toggles(array('colNames' => array(), 'whoNames' => array(), 'colMeta' => array(), 'whoMeta' => array(), 'aliasMap' => array()));
    $do = function ($t, $cond = '') use ($rows) { $p = prepare_rewrite_rules(parse_rewrite_rules('rewrite(ID, ' . ($cond === '' ? '' : $cond . ', ') . $t . ')'), array_keys($rows[0]), $rows); $o = array(); foreach ($rows as $i => $r) { $x = apply_rewrite_to_row($r, $i, $p); $o[] = isset($x['ID']) ? preg_replace('/^@@HTML/', '', $x['ID']) : '-'; } return $o; };
    foreach (array("'{val}: {PROTOCOL NO.}'" => array('R-1: 25001', 'R-2: '), "'{R&D}|{% EFFORT}|{AWARD #}'" => array('$5.00||<a href="x">A-1</a>', '|10|'), '"{Dean\'s pick}"' => array('yes', 'no'), "'{PI/CO-PI}, {Full Name}, {DUE (NEW)}'" => array('O&#039;Brien, Ann Lee, 1/5/2026', 'Kim, Bo Kim, '),
        "'{protocol no.}{PROTOCOL NO.}'" => array('2500125001', ''), "'[{NO SUCH}]'" => array('[]', '[]'), "'{no such: column}'" => array('{no such: column}', '{no such: column}'), "'{\"a\": 1} {}'" => array('{"a": 1} {}', '{"a": 1} {}'),
        "'<style>.k{color: red} .m{font-weight:bold}</style><b class=\"k\">{PROTOCOL NO.}</b>'" => array('<style>.k{color: red} .m{font-weight:bold}</style><b class="k">25001</b>', '<style>.k{color: red} .m{font-weight:bold}</style><b class="k"></b>')) as $t => $w)
        chk('RW ' . $t, $do($t) === $w, $J($do($t)));
    chk('RW with a condition', $do("'{PROTOCOL NO.}!'", 'STATUS = Open') === array('25001!', '-'), $J($do("'{PROTOCOL NO.}!'", 'STATUS = Open')));
    // a renamed journal column's old name with such a sign in it
    _snippet_journal_toggles(array('colNames' => array(), 'whoNames' => array('PICK'), 'colMeta' => array(), 'whoMeta' => array(array('kind' => 'field', 'key' => 'pick', 'name' => 'PICK')), 'aliasMap' => array("DEAN'S CHOICE" => 'PICK')));
    $r2 = array(array('ID' => 'R-1', 'PICK' => 'Ann')); $p = prepare_rewrite_rules(parse_rewrite_rules("rewrite(ID, \"{Dean's choice}/{Pick}\")"), array_keys($r2[0]), $r2); $x = apply_rewrite_to_row($r2[0], 0, $p); chk('RW an old name', $x['ID'] === '@@HTMLAnn/Ann', $J($x));
    _snippet_journal_toggles(array('colNames' => array(), 'whoNames' => array(), 'colMeta' => array(), 'whoMeta' => array(), 'aliasMap' => array()));
    // the pivot: its row fields, a name with a space or a sign in it; another column of the report is blank there, a style stays
    $pr = array(array('PROTOCOL NO.' => '25001', 'AWARD TYPE' => 'Grant', 'STATUS' => 'Open', 'AMT' => '5', 'R&D' => 'x'), array('PROTOCOL NO.' => '25002', 'AWARD TYPE' => 'Gift', 'STATUS' => 'Open', 'AMT' => '6', 'R&D' => 'y'));
    $pv = function ($t) use ($pr) { $h = generate_pivot_html($pr, array('rows' => array('PROTOCOL NO.', 'AWARD TYPE'), 'cols' => array(), 'vals' => 'AMT', 'agg' => array('sum'), 'aggFilters' => array(''), 'totalColAggs' => null, 'totalRowAggs' => null), 'theme-default', true, array(), parse_rewrite_rules('rewrite(AWARD TYPE, ' . $t . ')'));
        preg_match_all('~<t[hd][^>]*>(.*?)</t[hd]>~s', $h, $m); $o = array(); foreach ($m[1] as $x) if (strpos($x, 'zz') !== false) $o[] = trim(html_entity_decode(strip_tags($x), ENT_QUOTES, 'UTF-8')); return $o; };
    foreach (array("'zz {val} {PROTOCOL NO.}'" => array('zz Grant 25001', 'zz Gift 25002'), "'zz {AWARD TYPE}/{STATUS}/{R&D}/{a: b}'" => array('zz Grant///{a: b}', 'zz Gift///{a: b}')) as $t => $w) { $g = $pv($t); sort($g); sort($w); chk('RW pivot ' . $t, $g === $w, $J($g)); }
}

// ================================================================================ a condition on the journal's Notes (2026-12-29, notelook): lookup(ID, Notes = budget) was N/A, format(row, Notes > 0, ..) marked no row and Notes != budget all
if ($on('notes')) {
    // the page is held to the same list (p_aside.js: notecall.., noterule..): a report with three Notes columns, one with the one column Notes, that with a data column NOTES, and that with a table inside a cell which has one
    preg_match('~window\.__NQ = (\{.*?\n      \});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $Q = json_decode($m[1] ?? '', true) ?: array('rows' => array(array('AMT' => '')), 'toggles' => array(), 'marks' => array(), 'fields' => array(), 'stage' => array(), 'more' => array(), 'notes' => array(), 'texts' => array(), 'rules' => array(), 'one' => array(), 'own' => array(), 'nest' => array());
    $Q += array('old' => array(), 'column' => array(), 'tables' => array()); $Qs = array('' => $Q, '-one' => array_merge($Q, $Q['one']), '-own' => array_merge($Q, $Q['one'], $Q['own']), '-nest' => array_merge($Q, $Q['one'], $Q['nest'])); foreach ($Qs as $k => $q) foreach ($q['column'] as $i => $v) $Qs[$k]['rows'][$i]['NOTES'] = $v;
    $put = function ($notes) { $o = array(); foreach ($notes as $i => $x) $o[] = array('ID' => $i + 1, 'ROW_KEY' => $x[0], 'NOTE_TEXT' => $x[1], 'CREATED_BY' => $x[3], 'AUTHOR_NAME' => $x[3], 'CREATED_AT' => $x[4], 'PARENT_ID' => $x[6] ?? null, 'ATTACH_NAME' => null, 'NOTE_COL' => $x[2] === '' ? null : $x[2], 'IS_PRIVATE' => ($x[5] ?? 0) === 1 ? '1' : null); $GLOBALS['DB']['notes'] = $o; };
    $GLOBALS['DB']['marks'] = array_map(function ($k) { return array('TOGGLE_KEY' => 'chk', 'ROW_KEY' => $k, 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-20'); }, $Q['marks']); t_store(array('stage' => $Q['stage']));
    // a scheduled run of the report $q up to its rows. $out: the Notes columns are ticked for exports, and in the mail
    $run = function ($q, $out, $top = array(), $vo = array(), $rows = null) {
        $more = $q['more']; if (!$out) foreach ($more as $i => $c) unset($more[$i]['export']);
        $r = t_run($rows ?: $q['rows'], t_state($q['fields'], $vo + array('journalRowNotes' => true, 'journalNotesExport' => $out, 'journalNotesMore' => $more, 'journalNotesOld' => $q['old'], 'journalToggles' => $q['toggles']), $top));
        penumbra_sched_notes_col(empty($r['journalToggleResolver']) ? '' : journalResolverNotesNames($r['journalToggleResolver'])); return $r;
    };
    $lay = function ($q, $hide, $more = array(), $n = 0) { $all = array_keys(array_keys($q['rows'][0])); if ($n) $all = range(0, $n - 1); return $more + array('columnOrder' => $all, 'visibleColumns' => array_values(array_diff($all, (array)$hide))); };
    foreach ($Qs as $of => $q) {
        $put($q['notes']); $cols = array_keys($q['rows'][0]); $n = $want = 0;
        foreach (array('' => true, ', the notes not in the mail' => false) as $how => $out) {
            $run($q, $out); $head = '';
            foreach ($q['texts'] as $x) {
                if (count($x) === 1) { $head = $x[0]; continue; }
                $g = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(execute_email_snippet($x[0], $q['rows'], $cols, 'standard')), ENT_QUOTES, 'UTF-8'))); $n++; chk("NQ$of $head$how: $x[0]", $g === $x[1], $J($g) . ' wanted ' . $J($x[1]));
            }
        }
        // ...the rows a pivot's value filter counts
        foreach ($q['rules'] as $x) {
            if (strpos($x[0], 'NOTES_2') !== false) continue;   // (NQ-sent)
            $p = array('rows' => array('ID'), 'cols' => array(), 'vals' => 'AMT', 'agg' => array('sum'), 'aggFilters' => array($x[0]), 'totalColAggs' => null, 'totalRowAggs' => null); $run($q, true, $lay($q, array(), array('pivot' => $p))); $a = array();
            preg_match_all('~<tr[^>]*>(.*?)</tr>~s', generate_pivot_html($q['rows'], $p, 'theme-default', true), $m); foreach ($m[1] as $h) if (preg_match('~^\W*[AB]-\d .*?(?<![\w-])\$?(\d)00(?:\.00)?$~', trim(preg_replace('/\s+/', ' ', strip_tags(str_replace('<', ' <', $h)))), $d)) $a[] = $d[1];
            chk("NP$of $x[0]", implode(',', $a) === $x[1], implode(',', $a) . ' wanted ' . $x[1]);
        }
        chk("NQ-all$of", $n === 2 * count(array_filter($q['texts'], function ($x) { return count($x) > 1; })) && $n > 11, "$n prints");
    }
    // a skip condition with such a lookup() was not answered; one that finds nothing still is not
    $put($Q['notes']); $run($Q, false); $cols = array_keys($Q['rows'][0]);
    foreach (array('lookup(ID, Notes = budget) = A-1' => true, 'lookup(ID, Notes = budget) = A-4' => false, 'lookup(AMT, Notes = plan) > 100' => true, "lookup(PI, {Dean's notes} contains x) = Smith" => true, 'count(PI = lookup(PI, Notes = budget)) = 2' => true, 'lookup(ID, Notes = secret) = A-2' => null) as $t => $w) {
        $g = evaluate_custom_condition($t, $Q['rows'], $cols, 'standard'); chk("NQ-skip $t", $g === $w, $J($g));
    }
    // format() and rewrite(): the rows a condition takes, told by AMT, in each layout a mail's table has. A layout that hides the key (ID) takes away what a row's notes are found by
    $html = function ($r, $s) { return generate_report_html($r['data'], $r['viewMode'], 'theme-default', 'T', false, '', true, null, '', '', '', null, array(), $r['groupAgg'] ?? null, parse_format_rules($s), parse_rewrite_rules($s)); };
    $rule = function ($c) { return "format(cell, PI, $c, color: rgb(1, 2, 3)) format(row, $c, background-color: rgb(4, 5, 6)) rewrite(PI, $c, 'N {val}')"; }; $only = function ($s) { return preg_replace('/ rewrite\(.*$/', '', $s); };
    $mark = function ($h, $cards = false) {
        $g = array(array(), array(), array()); $n = 0;
        foreach (preg_split($cards ? '~(?=<td valign="top" width="33%")~' : '~(?=<tr[ >])~', $h) as $x) {
            if (!preg_match('~>\s*(\d)00\s*<~', $x, $m)) continue;
            $n++; $y = str_replace(' ', '', $x); foreach (array(strpos($y, 'color:rgb(1,2,3)') !== false, strpos($y, 'color:rgb(4,5,6)') !== false, preg_match('~>\s*N \S~', $x)) as $i => $is) if ($is) $g[$i][] = $m[1];
        }
        return array($n, array_map(function ($a) { sort($a); return implode(',', $a); }, $g));
    };
    $tables = 0; $cards = array('cards' => array('open' => true, 'sent' => array('title' => 'PI', 'big' => 'AMT', 'fields' => array('AMT', 'PI', 'DEPT'))));
    foreach ($Qs as $of => $q) {
        $put($q['notes']); $none = array_map(function ($r) { return array_slice($r, 0, 2, true) + array('NOTHING' => '') + $r; }, $q['rows']); $c = count($none[0]); $by = array('groupBy' => 'DEPT'); $all = range(0, $c - 1);
        foreach (array('a table' => array(true, $lay($q, array())), 'the notes not in the mail' => array(false, $lay($q, array())), 'the key hidden' => array(false, $lay($q, 0)), 'the key hidden, the notes in the mail' => array(true, $lay($q, 0)), 'groups' => array(false, $lay($q, array(), $by)),
            'groups, the key hidden' => array(false, $lay($q, 0, $by)), 'groups that a row can be in twice, the key hidden' => array(false, $lay($q, 0, array('groupBy' => 'DEPT:dsemi'))), 'no layout' => array(false, array()), 'empty columns left out, the key hidden' => array(false, $lay($q, 0, array(), $c), array('hideEmptyCols' => 'blank'), $none), 'cards, the key hidden' => array(false, $lay($q, 0), $cards),
            'a mark and a pick list hidden too, empty columns left out' => array(false, array('columnOrder' => array_merge($all, array('__JOURNAL_TOGGLE__chk', '__JOURNAL_FIELD__stage')), 'visibleColumns' => array_slice($all, 1)), array('hideEmptyCols' => 'blank'), $none)) as $k => $l) {
            foreach (array_merge($q['rules'], $q['tables']) as $x) {
                $s = $rule($x[0]); if (count($x) > 2) $s = $only($s); $g = $mark($html($run($q, $l[0], $l[1] + array('reportSnippet' => $s), $l[2] ?? array(), $l[3] ?? null), $s), isset($l[2]['cards']));
                $tables++; chk("NR$of $k: $x[0]", $g === array(6, array($x[1], $x[1], $x[2] ?? $x[1])), $J($g) . ' wanted ' . $x[1]);
            }
        }
    }
    chk('NR-all', $tables > 400, "$tables tables"); $put($Q['notes']);
    // Custom Code with the one or the other alone, the key hidden
    foreach (array('format' => array($only($rule('Notes = plan')), array('4', '4', '')), 'rewrite' => array(preg_replace('/^.* rewrite\(/', 'rewrite(', $rule('Notes = plan')), array('', '', '4'))) as $k => $x) { $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $x[0]))), $x[0])); chk("NR-only $k()", $g === array(6, $x[1]), $J($g)); }
    foreach (array('= 1' => 1, '= 2' => 0) as $c => $w) { $s = "format(header, PI, count(Notes = plan) $c, color: rgb(1, 2, 3))"; $g = preg_match_all('~<th[^>]*rgb\(1, ?2, ?3\)~', $html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s))), $s)); chk("NR-only a heading: count(Notes = plan) $c", $g === $w, $J($g)); }
    $f = 'penumbra_rules_notes'; $r = $run($Q, true, $lay($Q, array())); $c = array_keys($r['data'][0]); $p = prepare_format_rules(parse_format_rules('format(row, AMT > 300, color: red) format(row, Reviewed = checked, color: red)'), $c, $r['data'], 'theme-default');
    chk('NR-others: a rule that reads no notes stays as it was read', count($p['row']) === 2 && function_exists($f) && $f($p['row'], $c, $r['data']) === $p['row'], $J($p['row']));
    // the page's own name for the Notes, by itself: rewrite() knows it with :copies alone, format() either way
    $q = $Qs['-one']; $put($q['notes']); foreach (array('__JOURNAL_NOTES = same' => array('2,3', ''), '{__JOURNAL_NOTES} = same' => array('2,3', '2,3'), '__JOURNAL_NOTES:copies > 1' => array('2,3', '2,3')) as $c => $w) foreach (array('' => array(), ', the key hidden' => 0) as $k => $hide) { $s = $rule($c); $g = $mark($html($run($q, false, $lay($q, $hide, array('reportSnippet' => $s))), $s)); chk("NR-page-name$k: $c", $g === array(6, array($w[0], $w[0], $w[1])), $J($g)); } $put($Q['notes']);
    // the notes of rows without a key are kept only where a rule asks for them
    foreach (array('AMT > 300' => false, 'AMT > 300 and PI = Lee' => false, 'Notes > 0' => true, 'budget' => true, 'PI = {Notes}' => true, 'count(Notes > 0) > 2' => true) as $c => $w) { $run($Q, false, $lay($Q, 0, array('reportSnippet' => $only($rule($c))))); chk("NR-asked: $c", !empty($GLOBALS['penumbra_notes_kept']['tables']) === $w); }
    // ...with the hidden columns such a rule names and no others, and a table of groups tells of itself what it did
    $r = $run($Q, false, $lay($Q, array(0, 3, 4), array('groupBy' => 'PI', 'reportSnippet' => $only($rule('Notes != {DEPT}'))))); $g = $GLOBALS['penumbra_notes_kept']['tables'][0]['hid'] ?? null; chk('NR-asked-columns', $g && array_values($g) === array('DEPT'), $J($g));
    chk('NR-groups-told: no more than without such a rule', empty($GLOBALS['penumbra_group_distinct_rows']) && empty($r['_groupRowIds']) && strpos(serialize($r['data']), "\0") === false, $J(array_keys($r)));
    // a layout that hides a column a rule compares the notes with, and not the key: a row of another table, with its key and without that column, is read by its key
    $run($Q, false, $lay($Q, 3, array('reportSnippet' => $only($rule('Notes != {DEPT}'))))); $g = journalExportNotesSearchValues(_snippet_journal_toggles(), array('ID' => 'A-4', 'PI' => 'nobody')); chk('NR-key-there: a row with its key is read by it', strpos((string)$g['NOTES'], 'old plan') !== false, $J($g));
    $c = array('ID', 'PI'); $p = prepare_format_rules(parse_format_rules('format(row, Notes = old, color: red)'), $c, array(), 'theme-default'); $p = function_exists($f) ? $f($p['row'], $c) : array(); $g = array();
    foreach (array('A-4', 'A-2') as $x) $g[] = !empty($p[0]['_notes']) && evaluate_format_condition(penumbra_noted_row(array('ID' => $x, 'PI' => 'nobody')), $p[0]['_parsed']); chk('NR-key-there: by a rule too', $g === array(true, false), $J($g));
    // ...and its own rows get that column's text back, R&D as it was typed
    $dep = array(array('ID' => 'B-1', 'PI' => 'Lee', 'AMT' => '100', 'DEPT' => 'R&amp;D'), array('ID' => 'B-2', 'PI' => 'Kim', 'AMT' => '200', 'DEPT' => 'Math')); $day = '2026-12-20 09:00:00'; $put(array(array('B-1', 'for R&D only', '', 'bo', $day), array('B-2', 'for R&D only', '', 'bo', $day)));
    foreach (array('Notes = {DEPT}' => '1', 'Notes != {DEPT}' => '2', 'DEPT = Math and Notes > 0' => '2') as $c => $w) { $s = $rule($c); $g = $mark($html($run($Q, false, $lay($Q, 3, array('reportSnippet' => $s), 4), array(), $dep), $s)); chk("NR-hidden-column: $c", $g === array(2, array($w, $w, $w)), $J($g)); }
    // two rows that look alike once the key is hidden, one with a note: each is taken by its own notes, whether the mail has them or not, and counted by them
    $two = array(array('ID' => 'B-1', 'PI' => 'Lee', 'AMT' => '100'), array('ID' => 'B-2', 'PI' => 'Lee', 'AMT' => '100'), array('ID' => 'B-3', 'PI' => 'Kim', 'AMT' => '200')); $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day)));
    foreach (array('Notes = plan' => '1,2', 'Notes = empty' => '1', 'Notes != zz' => '1,1,2', 'count(Notes = plan) = 2' => '1,1,2', 'count(Notes = plan) > 2' => '') as $c => $w) foreach (array('' => false, ', the notes in the mail' => true) as $how => $out) foreach (array('' => array(), ', in cards' => $cards) as $as => $vo) {
        $s = $rule($c); if ($c[0] === 'c') $s = $only($s); $g = $mark($html($run($Q, $out, $lay($Q, 0, array('reportSnippet' => $s), 3), $vo, $two), $s), (bool)$vo); chk("NR-alike: two rows alike but for their notes$how$as: $c", $g === array(3, array($w, $w, $c[0] === 'c' ? '' : $w)), $J($g));
    }
    // ...rewrite() alone, by how often a text is there
    $s = "rewrite(PI, Notes:copies > 1, 'N {val}')"; $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $two), $s)); chk('NR-copies-text: rewrite() alone', $g === array(3, array('', '', '1,2')), $J($g));
    // ...a table that is not known again, its rows in another order or one of them another: they are read by their key, so by nothing where that is hidden
    $put(array(array('B-1', 'a plan', '', 'bo', $day))); $s = $rule('Notes = plan');
    foreach (array('turned round' => function ($a) { return array_reverse($a); }, 'a cell of it changed' => function ($a) { $a[1]['PI'] = 'Poe'; return $a; }) as $how => $turn) foreach (array('' => array(array(), '1'), ', the key hidden' => array(0, '')) as $k => $x) {
        $r = $run($Q, false, $lay($Q, $x[0], array('reportSnippet' => $s), 3), array(), $two); $r['data'] = $turn($r['data']); $g = $mark($html($r, $s)); chk("NR-unknown: a table $how on the way$k", $g === array(3, array($x[1], $x[1], $x[1])), $J($g));
    }
    // ...and one that is drawn once more after others of the same run, as a mail that has to be cut is: four are kept
    $r = $run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $two); $g = array(); foreach (array('ID = B-1', 'ID = B-2', 'ID = B-3', 'AMT > 100') as $x) { $o = apply_search_filter_via_raw($r, $x, null); $g[] = array($mark($html($o, $s))[1][1], $mark($html($r, $s))[1][1]); }
    chk('NR-again: a table drawn again after others', $g === array(array('1', '1'), array('', '1'), array('', '1'), array('', '')), $J($g));
    // ...a quarter of a million rows is no mail: what a rule would read of each is not kept (1 KB a row)
    $g = array(); foreach (array(3, 250001) as $n) { $x = array_fill(0, $n, array('ID' => 'B-0') + $two[0]); $g[] = function_exists('penumbra_sched_notes_read') && penumbra_sched_notes_read($x, $x, array(), array('reportSnippet' => $s)) !== null; } $x = null;
    chk('NR-limit: rows by the hundred thousand', $g === array(true, false), $J($g));
    // ...and what is no list of rows goes through as it came
    $g = array(); foreach (array('no rows', null, false, array()) as $x) { try { $x = apply_state_logic($x, array('reportSnippet' => $s)); $g[] = is_array($x) && array_key_exists('data', $x) ? $x['data'] : $x; } catch (Throwable $e) { $g[] = get_class($e); } }
    chk('NR-no-rows: a text, null, false, an empty list', count($g) === 4 && $g[0] === 'no rows' && $g[3] === array() && !in_array('TypeError', $g, true), $J($g));
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-2', 'the old plan', '', 'bo', $day))); $s = $rule('= plan and Notes > 0'); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $two), $s)); chk('NR-alike-both: = plan and Notes > 0', $g === array(3, array('1,1', '1,1', '1,1')), $J($g));
    // ...each rule asked for itself
    $s = "format(cell, PI, Notes = plan, color: rgb(1, 2, 3)) format(row, Notes = zz, background-color: rgb(4, 5, 6)) rewrite(PI, Notes = empty, 'N {val}')"; $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $two), $s)); chk('NR-alike-rules: three rules, each with its own condition', $g === array(3, array('1,1', '', '2')), $J($g));
    // ...alike only once the empty column is left out of the mail, NULL there and '' here
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day)));
    $nul = array(array('ID' => 'B-1', 'PI' => 'Lee', 'X' => null, 'AMT' => '100'), array('ID' => 'B-2', 'PI' => 'Lee', 'X' => '', 'AMT' => '100'), array('ID' => 'B-3', 'PI' => 'Kim', 'X' => '', 'AMT' => '200'));
    foreach (array('Notes = plan' => '1,2', 'Notes = empty' => '1') as $c => $w) { $s = $rule($c); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 4), array('hideEmptyCols' => 'blank'), $nul), $s)); chk("NR-alike-trimmed: $c", $g === array(3, array($w, $w, $w)), $J($g)); }
    // a key of two columns, one of them hidden: B-1 and nothing is a row of its own, and not what is left of the others, which look alike
    $key = array(array('ID' => 'B-1', 'SEQ' => 'a', 'PI' => 'Lee', 'AMT' => '100'), array('ID' => 'B-1', 'SEQ' => 'b', 'PI' => 'Lee', 'AMT' => '100'), array('ID' => 'B-1', 'SEQ' => '', 'PI' => 'Kim', 'AMT' => '200')); $put(array(array("B-1\u{241F}a", 'a plan', '', 'bo', $day), array("B-1\u{241F}", 'the budget', '', 'bo', $day)));
    foreach (array('Notes = budget' => '2', 'Notes = plan' => '1', 'Notes = empty' => '1', 'count(Notes = budget) > 1' => '') as $c => $w) { $s = $rule($c); if ($c[0] === 'c') $s = $only($s); $g = $mark($html($run($Q, false, $lay($Q, 1, array('reportSnippet' => $s), 4), array('journalKeyColumns' => array('ID', 'SEQ')), $key), $s)); chk("NR-half-key: $c", $g === array(3, array($w, $w, $w)), $J($g)); }
    // a column of the key that is empty in the whole table, or in one of its groups, is left out there: the rows keep their notes
    $sfx = array(); foreach (array(array('B-1', '', 'Lee'), array('B-2', '', 'Lee'), array('B-3', 'x', 'Kim'), array('B-4', '', 'Kim')) as $i => $x) $sfx[] = array('ID' => $x[0], 'SFX' => $x[1], 'PI' => $x[2], 'AMT' => ($i + 1) . '00'); $put(array(array("B-1\u{241F}", 'the budget', '', 'bo', $day), array("B-3\u{241F}x", 'a plan', '', 'bo', $day), array("B-4\u{241F}", 'the budget', '', 'bo', $day)));
    foreach (array('budget' => '1,4', '!= budget' => '2,3', 'Notes > 0' => '1,3,4', 'Notes = empty' => '2', 'Notes != budget' => '2,3', 'Notes > 0 or AMT > 150' => '1,2,3,4') as $c => $w) foreach (array('' => array(array(), array_diff_key($sfx, array(2 => 1)), str_replace('3', '', $w)), ', in groups' => array(array('groupBy' => 'PI'), $sfx, $w)) as $how => $x) {
        $s = $rule($c); $x[2] = trim(preg_replace('/,,+/', ',', $x[2]), ','); $g = $mark($html($run($Q, false, $lay($Q, array(), $x[0] + array('reportSnippet' => $s), 4), array('journalKeyColumns' => array('ID', 'SFX'), 'hideEmptyCols' => 'blank'), array_values($x[1])), $s)); chk("NR-empty-key$how: $c", $g === array(count($x[1]), array($x[2], $x[2], $x[2])), $J($g) . ' wanted ' . $x[2]);
    }
    // a number by itself is looked for in the cells and the row's #, not in the number a row's notes go by, which starts at 0
    $one = $has = array(); foreach (array('a', 'b', 'c', 'd', 'e') as $i => $x) { $one[] = array('ID' => "B$x", 'PI' => 'Lee', 'AMT' => ($i + 4) . '00'); $has[] = array("B$x", 'a plan', '', 'bo', $day); } $put($has);
    foreach (array('3 and Notes > 0' => '6', '!= 3 and Notes > 0' => '4,5,7,8', '7 and Notes > 0' => '7') as $c => $w) { $s = $rule($c); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $one), $s)); chk("NR-place: $c", $g === array(5, array($w, $w, $w)), $J($g)); }
    // a hidden column that the rule names beside the notes: how often its value is there, and no word by itself is found in it, but by rewrite(), as on the page (2026-12-30, hidrow)
    $cop = array(); foreach (array(array('B-1', 'Lee', 'plan', '100'), array('B-2', 'Kim', 'X', '200'), array('B-3', 'Kim', 'X', '200'), array('B-4', 'Poe', 'Z', '400')) as $x) $cop[] = array('ID' => $x[0], 'PI' => $x[1], 'DEPT' => $x[2], 'AMT' => $x[3]); $put(array(array('B-1', 'the budget', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day), array('B-4', 'a plan for Z', '', 'bo', $day)));
    foreach (array('DEPT:copies > 1 and Notes > 0' => '2', 'DEPT:copies = 1 and Notes > 0' => '1,4', 'DEPT:copies > 1 or Notes = budget' => '1,2,2', 'DEPT != X and Notes > 0 and plan' => array('4', '1,4'), 'DEPT != X and Notes > 0 and != plan' => array('1', ''), 'count(Notes = {DEPT}) = 1' => '1,2,2,4', 'count(Notes != {DEPT}) = 4' => '', 'DEPT = X and Notes > 0' => '2', 'Notes = {DEPT}' => '4') as $c => $w) foreach (array('' => array(), ', in groups by it' => array('groupBy' => 'DEPT')) as $how => $grp) {
        $s = $rule($c); if ($c[0] === 'c') $s = $only($s); $g = $mark($html($run($Q, false, $lay($Q, array(0, 2), $grp + array('reportSnippet' => $s), 4), array(), $cop), $s)); $w = (array)$w; chk("NR-hidden-named$how: $c", $g === array(4, array($w[0], $w[0], $c[0] === 'c' ? '' : end($w))), $J($g));
    }
    // a count over the table reads its rows by names in capitals: the report's are not
    $low = array(array('id' => 'B-1', 'pi' => 'Lee', 'amt' => '100'), array('id' => 'B-2', 'pi' => 'Kim', 'amt' => '200'), array('id' => 'B-3', 'pi' => 'Zed', 'amt' => '300')); $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day)));
    foreach (array('count(Notes > 0) > 1' => '1,2,3', 'count(Notes > 0) > 2' => '') as $c => $w) { $s = str_replace('PI', 'pi', $only($rule($c))); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array('journalKeyColumns' => array('id')), $low), $s)); chk("NR-small-letters: $c", $g === array(3, array($w, $w, '')), $J($g)); }
    // ...and there its key is, a column the rule names hidden
    foreach ($low as $i => $x) $low[$i]['dept'] = $i ? 'math' : 'plan';
    foreach (array('Notes = {dept}' => '1', 'Notes != {dept}' => '2,3') as $c => $w) { $s = str_replace('PI', 'pi', $rule($c)); $g = $mark($html($run($Q, false, $lay($Q, 3, array('reportSnippet' => $s), 4), array('journalKeyColumns' => array('id')), $low), $s)); chk("NR-small-letters: $c", $g === array(3, array($w, $w, $w)), $J($g)); }
    $g = journalExportNotesSearchValues(_snippet_journal_toggles(), array('id' => 'B-1', 'pi' => 'nobody')); chk('NR-small-letters: a row with its key is read by it', strpos((string)$g['NOTES'], 'a plan') !== false, $J($g));
    // ...no word by itself is found in it, and in a mail of changes a row that is gone has its names in capitals
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day), array('B-9', 'gone now', '', 'bo', $day)));
    foreach (array('dept != zz and Notes > 0 and math' => array('', '', '3'), 'Notes = {dept}' => array('1', '1,4'), 'Notes != {dept}' => array('2,3', '2,3'), 'dept = gone and Notes > 0' => array('', '4')) as $c => $w) {
        $s = str_replace('PI', 'pi', $rule($c)); $r = $run($Q, false, $lay($Q, array(0, 3), array('reportSnippet' => $s), 4), array('journalKeyColumns' => array('id')), $low); $g = $mark($html($r, $s)); chk("NR-small-letters, both hidden: $c", $g === array(3, array($w[0], $w[0], $w[2] ?? $w[0])), $J($g));
        $was = array(array('ID' => 'B-9', 'PI' => 'Poe', 'AMT' => '400', 'DEPT' => 'gone')); foreach ($r['rawData'] as $x) $was[] = array_change_key_case($x, CASE_UPPER);
        $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], $was, null), array_keys($r['data'][0]), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']); $g = $mark($html($r, $s)); chk("NR-small-letters, changes: $c", $g === array(4, array($w[1], $w[1], $w[2] ?? $w[1])), $J($g));
    }
    // ...a changed cell says "[was:] .. [now:] ..": a rule that asks for the notes is asked about the row as it is now. No word by itself is found in a changed cell that is hidden
    $put(array(array('B-1', 'Kim called', '', 'bo', $day), array('B-2', 'Kim called', '', 'bo', $day), array('B-3', 'Lee called', '', 'bo', $day)));
    foreach (array('Notes = {PI}' => '1,2', 'Notes != {PI}' => '3', 'DEPT = Open and Notes > 0' => '1,2', 'DEPT != Open and Notes > 0' => '3', 'Open and Notes > 0' => '1,2', 'Shut and Notes > 0' => '', 'DEPT:copies > 1 and Notes > 0' => '1,2', 'count(DEPT = Open and Notes = Kim) = 2' => '1,2,3') as $c => $w) foreach (array('' => 0, ', in small letters' => 0, ', DEPT hidden' => array(0, 3)) as $how => $hide) {
        $x = array(); foreach (array('Kim,Open', 'Kim,Open', 'Kim,Void') as $i => $y) { $y = explode(',', $y); $x[] = array('ID' => 'B-' . ($i + 1), 'PI' => $y[0], 'AMT' => ($i + 1) . '00', 'DEPT' => $y[1]); } $was = $x; $was[0]['PI'] = $was[2]['PI'] = 'Lee'; $was[0]['DEPT'] = 'Shut'; $s = $rule($c); $k = 'ID';
        if ($how === ', in small letters') { $x = array_map('array_change_key_case', $x); $s = str_replace('PI', 'pi', $s); $k = 'id'; } $t = $w; if (is_array($hide) && $c === 'Open and Notes > 0') $w = '';
        $r = $run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array('journalKeyColumns' => array($k)), $x); $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], $was, array('ID')), array_keys($r['data'][0]), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']);
        $g = $mark($html($r, $s)); chk("NR-changed-cell$how: $c", $g === array(3, array($w, $w, strpos($c, 'count(') === 0 ? '' : $t)) && substr_count(json_encode($r['data']), '[was:]') === (is_array($hide) ? 2 : 3), $J($g) . ' wanted ' . $w);
    }
    // a hidden column whose name ends in "notes" is that column and not the journal's Notes: a rule on it does what it does on a report without notes, beside a rule that asks for them too
    $x = array(); foreach (array('Copies,', 'Physics,late', 'Shipping,late') as $i => $y) { $y = explode(',', $y); $x[] = array('ID' => 'B-' . ($i + 1), 'DEPT' => $y[0], 'AMT' => ($i + 1) . '00', 'PI NOTES' => $y[1]); } $put(array(array('B-1', 'the report is late', '', 'bo', $day), array('B-3', 'x', '', 'bo', $day)));
    foreach (array('PI NOTES = late', 'PI NOTES > 0', 'PI NOTES = empty', 'PI NOTES != late', 'count(PI NOTES = late) = 1', 'count(PI NOTES > 0) = 2', '"PI NOTES" = late', '{PI NOTES} = late') as $c) foreach (array('' => array(), ', hidden' => 3, ', the key too' => array(0, 3)) as $how => $hide) foreach (array('', ', beside another') as $k => $but) {
        $s = str_replace(array('cell, PI,', 'rewrite(PI'), array('cell, DEPT,', 'rewrite(DEPT'), $rule($c)) . ($k ? ' format(cell, AMT, Notes = zz, font-weight: bold)' : ''); $g = array(); foreach (array(true, false) as $z) $g[] = $mark($html($run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array('journalRowNotes' => $z), $x), $s)); chk("NR-notes-name$how$but: $c", $g[0] === $g[1] && $g[0][0] === 3 && ($hide || $c !== 'PI NOTES = late' || $g[0][1] === array('2,3', '2,3', '2,3')), $J($g));
    }
    // a word by itself is looked for in the notes too: beside a hidden column such a rule is asked about the whole row
    $x = array(array('ID' => 'B-1', 'PI' => 'Lee', 'AMT' => '100', 'DEPT' => 'Math'), array('ID' => 'B-2', 'PI' => 'Kim', 'AMT' => '200', 'DEPT' => 'Law')); $put(array(array('B-1', 'budget', '', 'bo', $day), array('B-2', 'budget', '', 'bo', $day)));
    foreach (array('budget and PI = Lee' => '1', 'budget and PI != Lee' => '2', '(budget or zz) and PI != Lee' => '2', 'zz and PI != Lee' => '', 'count(budget and PI != Lee) = 1' => '1,2') as $c => $w) foreach (array('' => 1, ', the key too' => array(0, 1)) as $how => $hide) {
        $s = str_replace(array('cell, PI,', 'rewrite(PI'), array('cell, DEPT,', 'rewrite(DEPT'), $rule($c)); $g = $mark($html($run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array(), $x), $s)); chk("NR-word-hidden$how: $c", $g === array(2, array($w, $w, strpos($c, 'count(') === 0 ? '' : $w)), $J($g) . ' wanted ' . $w);
    }
    // ...but the pieces of a call that a rule cannot work out are no such word: these print as without the notes, and the hidden column beside it is read (2026-12-30, hidrow)
    foreach (array('w' => 'count(AMT > 50) > 1 or PI = Lee', 'w ' => 'count(AMT > 50) > 1 or PI:copies = 1', 'r' => 'lookup(AMT, PI = Lee) = 1 or PI = Lee', 'c' => 'PI != Lee or lookup(AMT, PI = Lee) = 1') as $k => $c) foreach (array('' => 1, ', the key too' => array(0, 1)) as $how => $hide) {
        $s = trim($k) === 'w' ? "rewrite(DEPT, $c, 'N {val}')" : ($k === 'r' ? "format(row, $c, background-color: rgb(4, 5, 6))" : "format(cell, DEPT, $c, color: rgb(1, 2, 3))"); $g = array(); foreach (array(true, false) as $z) $g[] = $mark($html($run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array('journalRowNotes' => $z), $x), $s)); chk("NR-word-call$how: $c", $g[0] === $g[1] && $g[0] === array(2, array($k === 'c' ? '2' : '', $k === 'r' ? '1' : '', $k === 'w' ? '1' : ($k === 'w ' ? '1,2' : ''))), $J($g));
    }
    // ...a heading's highlight as well
    $put(array(array('B-1', 'budget', '', 'bo', $day)));
    foreach (array('budget and PI = Lee' => 1, 'budget and PI != Lee' => 0, 'budget' => 1) as $c => $w) foreach (array('' => array(), ', hidden' => 1, ', the key too' => array(0, 1)) as $how => $hide) { $r = $run($Q, false, $lay($Q, $hide, array('columnHighlights' => array('DEPT' => array(array('id' => 'h', 'w' => $c, 'css' => 'color: rgb(1, 2, 3)', 'hd' => true)))), 4), array(), $x); $g = preg_match_all('~<th[^>]*rgb\(1, ?2, ?3\)~', $html($r, '')); chk("NR-word-heading$how: $c", $g === $w, $J($g)); }
    // the journal's own columns beside the notes, by an old name too, a column called 2025, and a total: as the rows have them, in a mail of the changes too, whose table has no list, text, date, who or when, and in it a changed cell says "[was:] .. [now:] .."
    $qj = array('toggles' => array(array('key' => 'chk', 'label' => 'Reviewed', 'oldLabels' => array('Seen'))), 'fields' => array_merge($Q['fields'], array(array('key' => 'who', 'type' => 'text', 'label' => 'Reader'), array('key' => 'due', 'type' => 'date', 'label' => 'Due')))) + $Q; $marks = $GLOBALS['DB']['marks']; $store = $GLOBALS['DB']['fields'];
    $GLOBALS['DB']['marks'] = array(array('TOGGLE_KEY' => 'chk', 'ROW_KEY' => 'B-1', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-20')); t_store(array('stage' => array('B-1' => 'o1', 'B-2' => 'o2'), 'who' => array('B-1' => 'Lee', 'B-2' => 'Kim'), 'due' => array('B-1' => '2026-12-20'))); $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-2', 'a plan', '', 'bo', $day)));
    $x = array(); foreach (array('40,200', '40,200', '5,300') as $i => $y) { $y = explode(',', $y); $x[] = array('ID' => 'B-' . ($i + 1), 'PI' => 'Lee', 'AMT' => ($i + 1) . '00', 'QTY' => $y[0], '2025' => $y[1]); } $was = $x; $was[0]['QTY'] = '10'; $was[0]['2025'] = '100'; $was[2]['PI'] = 'Old'; $jn = array('__JOURNAL_TOGGLE__chk', '__JOURNAL_FIELD__stage', '__JOURNAL_FIELD__who', '__JOURNAL_FIELD__due');
    foreach (array('{2025} = 200 and Notes > 0' => '1,2', '{2025} != 200 and Notes > 0' => '', 'count({2025} = 200 and Notes > 0) = 2' => '1,2,3', 'Stage = Open and Notes > 0' => '1', 'Stage != Open and Notes > 0' => '2', 'Progress = Open and Notes > 0' => '1', 'Reader != Lee and Notes = plan' => '2', 'Due = empty and Notes > 0' => '2', '{Stage by} = jdoe and Notes > 0' => '1,2', 'Seen = checked and Notes > 0' => '1', 'Reviewed != checked and Notes > 0' => '2', 'count(plan and Seen = checked) = 1' => '1,2,3', 'sum(QTY, Notes > 0) = 80' => '1,2,3', 'max(QTY, Notes = plan) = 40' => '1,2,3', 'distinct(QTY, Notes > 0) = 1' => '1,2,3') as $c => $w) foreach (array('all shown' => null, 'hidden' => array(1, 2)) as $k => $vis) foreach (array('', ', changes') as $how) {
        $s = $rule($c); $r = $run($qj, false, array('reportSnippet' => $s) + ($vis ? array('columnOrder' => array_merge($jn, array(0, 1, 2, 3, 4)), 'visibleColumns' => $vis) : array()), array('journalToggleWho' => true), $x);
        if ($how) { $old = journalDecorateRowsWithToggles($was, $r); $sig = journalStripWhoCols($r['data'], $r); $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff(journalDecorateRowsWithToggles($r['rawData'], $r), $old, array('ID')), array_values(array_diff(array_map('strval', array_keys($sig[0])), array('#'))), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']); }
        $g = $mark($html($r, $s)); chk("NR-journal-cell $k$how: $c", $g === array(3, array($w, $w, preg_match('/^[a-z]+\(/', $c) ? '' : $w)), $J($g) . ' wanted ' . $w);
    }
    // ...of rows that look alike as well
    foreach (array('Seen = checked and Notes > 0' => '100', 'plan and Seen = checked' => '100', 'plan and Stage != Open' => '010', 'count(plan and Seen = checked) = 1' => '111', 'count(plan and Reviewed = checked) = 1' => '111', 'count(Progress = Open and Notes = plan) = 1' => '111', 'sum(QTY, plan and Seen = checked) = 40' => '111') as $c => $w) {
        $s = $only($rule($c)); $r = $run($qj, false, array('reportSnippet' => $s, 'columnOrder' => array_merge($jn, array(0, 1, 2, 3, 4)), 'visibleColumns' => array(1)), array(), $x); $g = '';
        preg_match_all('~<tr[^>]*>(?:(?!</tr>).)*Lee(?:(?!</tr>).)*</tr>~s', $html($r, $s), $m); foreach ($m[0] as $h) $g .= preg_match('~rgb\(4, ?5, ?6\)~', $h) ? 1 : 0; chk("NR-journal-alike: $c", $g === $w, "$g wanted $w");
    }
    $GLOBALS['DB']['marks'] = $marks; $GLOBALS['DB']['fields'] = $store;
    // a mail of the changes since the last one: a changed row says what each cell was, and has the notes it had
    $put(array(array('A-1', 'the budget', '', 'bo', $day), array('A-3', 'a plan', '', 'bo', $day)));
    foreach (array('' => array(), ', the key hidden' => 0) as $how => $hide) foreach (array('Notes > 0' => '1,3', 'Notes = empty' => '2,4', 'Notes = budget' => '1') as $c => $w) {
        $s = $rule($c); $r = $run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s)), array(), array_slice($Q['rows'], 0, 4)); $was = array(); foreach ($r['rawData'] as $i => $x) $was[] = array_change_key_case($i < 2 ? array('DEPT' => 'Arts') + $x : $x, CASE_UPPER);
        $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], $was, array('ID')), array_keys($r['data'][0]), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']); $h = $html($r, $s); $g = $mark($h); chk("NR-changes$how: $c", $g === array(4, array($w, $w, $w)) && strpos($h, 'Arts') !== false, $J($g));
    }
    // ---- a rule that names another hidden column as well: the calls, the task's filter and a skip condition go on reading each row by its key
    $marks = $GLOBALS['DB']['marks']; $GLOBALS['DB']['marks'] = array(array('TOGGLE_KEY' => 'chk', 'ROW_KEY' => 'B-1', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-20')); $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day)));
    $lay2 = function ($see, $s = '') { return array('columnOrder' => array(0, 1, 2, '__JOURNAL_TOGGLE__chk'), 'visibleColumns' => $see, 'reportSnippet' => $s); };
    foreach (array('Notes > 0 and Reviewed = checked', 'Notes != {ID} or Reviewed = 0', 'Notes > 0') as $c) {
        $r = $run($Q, false, $lay2(array(1, 2), $only($rule($c))), array(), $two); $cols = array_keys($two[0]); $g = array();
        foreach (array('count(Notes > 0)', 'count(Notes = empty)', 'lookup(ID, Notes = plan)', 'sum(AMT, Notes > 0)') as $t) $g[] = trim(strip_tags(execute_email_snippet($t, $r['rawData'], $cols, 'standard')));
        $g[] = evaluate_custom_condition('count(Notes > 0) = 2', $r['rawData'], $cols, 'standard'); foreach (array('Notes > 0', 'Notes = empty') as $t) $g[] = count(apply_search_filter_via_raw($r, $t, null)['data']);
        chk("NR-calls: beside a rule on $c", $g === array('2', '1', 'B-1', '300', true, 2, 1), $J($g));
    }
    // two rows alike but for a check mark the table shows
    foreach (array('Notes = plan' => '1,2', 'Notes = empty' => '1', 'Notes != {ID}' => '1,1,2') as $c => $w) { $s = $rule($c); $g = $mark($html($run($Q, false, $lay2(array(1, 2, '__JOURNAL_TOGGLE__chk'), $s), array(), $two), $s)); chk("NR-alike-mark: $c", $g === array(3, array($w, $w, $w)), $J($g)); }
    // a mail filtered for each of its people has some of the rows; the whole table after them has them all again
    $GLOBALS['DB']['marks'] = array(); $ppl = array(); foreach (array(array('B-1', 'Lee', '100', 'ann'), array('B-2', 'Lee', '100', 'bob'), array('B-3', 'Kim', '200', 'bob')) as $x) $ppl[] = array('ID' => $x[0], 'PI' => $x[1], 'AMT' => $x[2], 'OWNER' => $x[3]);
    foreach (array('Notes = plan' => array('1', '2', '1,2'), 'Notes = empty' => array('', '1', '1')) as $c => $w) {
        $s = $rule($c); $r = $run($Q, false, $lay($Q, array(0, 3), array('reportSnippet' => $s), 4), array(), $ppl); $all = $html($r, $s); $g = array();
        foreach (array('ann', 'bob') as $u) $g[] = $mark($html(apply_search_filter_via_raw($r, 'OWNER = {USERNAME}', array('username' => $u)), $s)); $g[] = $mark($html($r, $s));
        foreach (array('ann', 'bob', 'everybody, last') as $i => $u) chk("NR-people: $c, $u", $g[$i] === array($i + 1, array($w[$i], $w[$i], $w[$i])), $J($g[$i])); chk("NR-people: $c, everybody, first", $mark($all) === $g[2], $J($mark($all)));
    }
    // ...a row that is not in the mail and looks like one that is: another filter, the first group alone, groups by their sum, a row that is gone
    $of = function ($a) { $o = array(); foreach ($a as $x) $o[] = array_combine(array('ID', 'TEAM', 'DEPT', 'PI', 'AMT'), array($x[0], $x[1], $x[2], 'Lee', $x[3])); return $o; }; $semi = $of(array(array('B-1', 'red; blue', 'X', '100'), array('B-2', 'red; blue', 'Y', '100'), array('B-3', 'green', 'X', '300'))); $top = $of(array(array('B-1', 'red', 'X', '100'), array('B-2', 'red', 'X', '200'), array('B-3', 'blue', 'X', '100')));
    $by = array('groupBy' => 'TEAM', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum'));
    foreach (array('one filter, a row in two groups' => array($semi, 'B-2', array('groupBy' => 'TEAM:dsemi'), 'DEPT = X', 3, array('', '1,1,3')), 'one filter' => array($semi, 'B-2', array('groupBy' => 'TEAM'), 'DEPT = X', 2, array('', '1,3')), 'the first group' => array($top, 'B-1', $by + array('groupLimit' => array('n' => 1, 'dir' => 'top', 'other' => false)), null, 1, array('', '1')),
        'the group with the sum' => array($top, 'B-1', $by, 'sum of AMT > 250', 2, array('1', '2')), 'the group without it' => array($top, 'B-1', $by, 'sum of AMT < 250', 1, array('', '1'))) as $how => $x) {
        $put(array(array($x[1], 'a plan', '', 'bo', $day))); foreach (array('Notes = plan', 'Notes = empty') as $i => $c) { $s = $rule($c); $r = $run($Q, false, $lay($Q, array(0, 1, 2), $x[2] + array('reportSnippet' => $s), 5), array(), $x[0]); if ($x[3]) $r = apply_search_filter_via_raw($r, $x[3], null); $w = $x[5][$i]; $g = $mark($html($r, $s)); chk("NR-part, $how: $c", $g === array($x[4], array($w, $w, $w)), $J($g)); }
    }
    $gone = array($top[2], $top[1]); $gone[0]['ID'] = 'B-9'; $put(array(array('B-9', 'a plan', '', 'bo', $day))); foreach (array('' => array(array('1', '1,2')), ', the rows that are gone left out' => array(array('', '1,2'), "__SNAP_TYPE != 'Removed Rows'")) as $how => $x) foreach (array('Notes = plan', 'Notes = empty') as $i => $c) {
        $s = $rule($c); $r = $run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 5), array(), array_slice($top, 1)); $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], $gone, null), array_keys($r['data'][0]), true); if (isset($x[1])) $r['data'] = penumbra_filter_diff_groups($r['data'], penumbra_extract_snap_type_clauses($x[1]));
        $r['viewMode'] = 'grouped'; unset($r['groupAgg']); $w = $x[0][$i]; $g = $mark($html($r, $s)); chk("NR-part, changes$how: $c", $g === array(isset($x[1]) ? 2 : 3, array($w, $w, $w)), $J($g));
    }
    // a mail of changes: a key column that changed says what it was and what it is, and its row is still found; a row that is gone has the notes of its own key and not those of one that looks like it
    $now = $old = array(); foreach (array(array('B-1', 'b', 'Lee', '100'), array('B-2', 'a', 'Kim', '200')) as $x) $now[] = array_combine(array('ID', 'SEQ', 'PI', 'AMT'), $x);
    foreach (array(array('B-1', 'a', 'Lee', '100'), array('B-2', 'a', 'Kim', '200'), array('B-9', 'b', 'Lee', '100'), array('B-8', 'a', 'Poe', '300')) as $x) $old[] = array_combine(array('ID', 'SEQ', 'PI', 'AMT'), $x);
    $put(array(array("B-1\u{241F}b", 'a plan', '', 'bo', $day), array("B-8\u{241F}a", 'a plan', '', 'bo', $day)));
    foreach (array('' => array(), ', the key hidden' => array(0), ', all of the key hidden' => array(0, 1), ', no layout' => null) as $how => $hide) foreach (array('Notes = plan' => '1,3', 'Notes = empty' => '1,2') as $c => $w) {
        $s = $rule($c); $r = $run($Q, false, $hide === null ? array('reportSnippet' => $s) : $lay($Q, $hide, array('reportSnippet' => $s), 4), array('journalKeyColumns' => array('ID', 'SEQ')), $now);
        $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], $old, array('ID')), array_keys($r['data'][0]), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']); $g = $mark($html($r, $s)); chk("NR-changes-key$how: $c", $g === array(4, array($w, $w, $w)), $J($g));
        $g = trim(strip_tags(execute_email_snippet('count(Notes = plan) lookup(PI, Notes = plan)', $now, array_keys($now[0]), 'standard'))); chk("NR-changes-calls$how: beside $c", $g === '1 Lee', $J($g));
    }
    // a count over the table asks the parts of a nested one, which have their row's notes
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-3', 'a plan', '', 'bo', $day))); $nest = array(); foreach (array('[{"KIND":"x","N":"5"},{"KIND":"y","N":"7"}]', '[{"KIND":"x","N":"1"}]', '[{"KIND":"z","N":"2"}]') as $i => $x) $nest[] = array('ID' => 'B-' . ($i + 1), 'PI' => 'P', 'AMT' => ($i + 1) . '00', 'SUB' => "@@JSON$x");
    foreach (array('count(Notes > 0 and KIND = x) = 1' => '1,2,3', 'count(Notes > 0 and KIND = x) > 1' => '', 'sum(N, Notes > 0) = 14' => '1,2,3', 'count(Notes = empty and KIND = x) = 1' => '1,2,3') as $c => $w) {
        foreach (array('' => array(), ', the key hidden' => 0) as $how => $hide) { $s = $only($rule($c)); $g = $mark($html($run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array(), $nest), $s)); chk("NR-nested$how: $c", $g === array(3, array($w, $w, '')), $J($g)); }
    }
    // ...and does not hang on what another rule names: rows that differ in a hidden column of that rule alone have the same notes to it
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-2', 'a plan', '', 'bo', $day))); $hid = array(); foreach (array('Lee', 'Lee', 'Kim') as $i => $x) $hid[] = array('ID' => 'B-' . ($i + 1), 'PI' => $x, 'AMT' => $i < 2 ? '100' : '200', 'DEPT' => array('Law', 'Math', 'Law')[$i]);
    foreach (array('' => '', ', beside a rule on a hidden column' => ' format(row, Notes > 0 and DEPT = Law, font-weight: bold)') as $how => $x) foreach (array('count(Notes = plan) = 2' => '1,1,2', 'count(Notes = empty) > 1' => '') as $c => $w) {
        $s = $only($rule($c)) . $x; $g = $mark($html($run($Q, false, $lay($Q, array(0, 3), array('reportSnippet' => $s), 4), array(), $hid), $s)); chk("NR-beside$how: $c", $g === array(3, array($w, $w, '')), $J($g));
    }
    // a rule on the row's number, rows that look alike and have other notes
    $put(array(array('B-1', 'a plan', '', 'bo', $day), array('B-2', 'the old plan', '', 'bo', $day)));
    foreach (array('# = 2 and Notes != zz' => '1', '# > 1 and Notes != zz' => '1,2') as $c => $w) { $s = $rule($c); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s), 3), array(), $two), $s)); chk("NR-alike-number: $c", $g === array(3, array($w, $w, $w)), $J($g)); }
    // thousands of rows that look alike, and a # in the condition: no row is asked about with every other
    $many = $nt = array(); for ($i = 0; $i < 1500; $i++) { $many[] = array('ID' => "B-$i", 'PI' => "Person $i", 'AMT' => (string)$i, 'DEPT' => 'Dept ' . ($i % 3)); if ($i % 10 === 0) $nt[] = array("B-$i", "note $i", '', 'bo', $day); } $put($nt); $ms = array(); $s = $rule('Notes != "PO #12" and AMT >= 0');
    foreach (array('shown' => array(), 'hidden' => array(0, 1, 2)) as $k => $hide) { $t0 = microtime(true); $h = $html($run($Q, false, $lay($Q, $hide, array('reportSnippet' => $s), 4), array(), $many), $s); $ms[$k] = microtime(true) - $t0; $ms["$k, marked"] = substr_count(str_replace(' ', '', $h), 'rgb(4,5,6)') > 1499; }
    chk('NR-many: 1,500 rows of three kinds, the key hidden', $ms['shown, marked'] && $ms['hidden, marked'] && $ms['hidden'] < 6 * $ms['shown'] + 0.5, $J($ms));
    $GLOBALS['DB']['marks'] = $marks;
    // ---- NOTES_2, what a mail calls the journal's Notes beside a data column NOTES: count() and a skip condition read it as ever; the page has no such name, so lookup(), format() and rewrite() have none
    $q = $Qs['-own']; $put($q['notes']); $r = $run($q, false); $cols = array_keys($q['rows'][0]);
    foreach (array('count(NOTES_2 > 0)' => '5', 'count({NOTES_2} = empty)' => '1', 'count({NOTES_2} = same)' => '2', 'sum(AMT, NOTES_2 = same)' => '500', 'lookup(ID, NOTES_2 > 0)' => 'N/A') as $t => $w) { $g = trim(strip_tags(execute_email_snippet($t, $q['rows'], $cols, 'standard'))); chk("NQ-sent $t", $g === $w, $J($g)); }
    foreach (array('count(NOTES_2 > 0) = 5' => true, 'count({NOTES_2} = same) = 3' => false, 'count({NOTES_2} = empty) = 1' => true, 'lookup(ID, NOTES_2 = same) = B-2' => null) as $t => $w) { $g = evaluate_custom_condition($t, $q['rows'], $cols, 'standard'); chk("NQ-sent-skip $t", $g === $w, $J($g)); }
    // ---- a walk by chance: reports of a few rows, many of them alike once the key is hidden, by every way a mail's table comes about. What a row is, count(the condition) says of that row alone; a rule takes it where that is so
    mt_srand(1229); $any = function ($a) { return $a[mt_rand(0, count($a) - 1)]; }; $bad = array(); $seen = array(); $said = array(); $plain = function ($x) { return trim(strip_tags(preg_replace('~^.*\[now:\]</b>\s*~s', '', $x))); };
    $of = array('Notes > 0', 'Notes = 0', 'Notes = budget', 'Notes != budget', 'Notes = empty', 'Notes >= 2', "{Dean's notes} = empty", "{Dean's notes} contains plan", 'Notes != {ID}', 'Notes contains {GRP}', '{__JOURNAL_NOTES} > 0', 'Notes = {DEPT}', 'Notes != {PART}', 'Notes contains {DEPT}'); $by = array('AMT > 100', 'DEPT = Math', 'GRP = g1', 'Reviewed = checked', 'ID != B-3', 'budget');
    for ($i = 0; $i < 260; $i++) {
        $rows = $old = $notes = $marks2 = array(); $keys = $any(array(array('ID'), array('ID', 'PART'))); $key = function ($r) use ($keys) { return implode("\u{241F}", array_map(function ($k) use ($r) { return $r[$k]; }, $keys)); };
        foreach (range(1, mt_rand(3, 9)) as $k) $rows[] = array('ID' => "B-$k", 'PI' => $any(array('Lee', 'Lee', 'Kim', 'Lee; Kim')), 'AMT' => $any(array('100', '200')), 'OWNER' => $any(array('ann', 'bob')), 'PART' => $any(array('a', 'b')), 'DEPT' => $any(array('Math', 'Law')), 'GRP' => $any(array('g1', '')), 'NIX' => '');
        foreach ($rows as $r) { foreach (range(0, $any(array(0, 0, 1, 1, 2))) as $k) if ($k) $notes[] = array($key($r), $any(array('the budget', 'a plan', 'g1', "O'Brien wrote", 'a <b> & c', 'Math, then Law', 'Law')), $any(array('', '', $Q['more'][0]['key'])), 'bo', $day); if (!mt_rand(0, 2)) $marks2[] = array('TOGGLE_KEY' => 'chk', 'ROW_KEY' => $key($r), 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-20'); }
        foreach ($rows as $r) { $k = mt_rand(0, 5); if ($k === 0) continue; if ($k === 1) $r['AMT'] = '150'; if ($k === 2) $r['PART'] = $r['PART'] === 'a' ? 'b' : 'a'; if ($k === 3) $r['DEPT'] = $r['DEPT'] === 'Math' ? 'Law' : 'Math'; if ($k === 4) $r['GRP'] = 'g3'; $old[] = $r; } if (mt_rand(0, 1)) { $r = $any($rows); $r['ID'] = 'B-99'; $old[] = $r; if (mt_rand(0, 1)) $notes[] = array($key($r), 'the budget', '', 'bo', $day); }
        $put($notes); $GLOBALS['DB']['marks'] = $marks2; $way = $any(array('all', 'cards', 'no layout', 'a filter', 'people', 'changes', 'changes of people')); $c = $any($of); if (mt_rand(0, 1)) $c .= $any(array(' and ', ' or ')) . $any(mt_rand(0, 1) ? $of : (strpos($way, 'changes') === 0 ? array_values(array_diff($by, array('Reviewed = checked'))) : $by));
        $s = "format(row, $c, background-color: rgb(4, 5, 6))" . $any(array('', ' format(cell, PI, ' . $any($by) . ' and Notes != zz, font-weight: bold)')); $hide = array(0); foreach (array(2, 3, 4, 5, 6) as $k) if (mt_rand(0, 1)) $hide[] = $k; $vo = array('journalKeyColumns' => $keys) + (mt_rand(0, 2) ? array() : array('hideEmptyCols' => 'blank'));
        $out = strpos($way, 'changes') !== 0 && !mt_rand(0, 2); $grp = $way === 'cards' || mt_rand(0, 1) ? array() : array('groupBy' => $any(array('DEPT', 'PI', 'PI:dsemi'))) + (mt_rand(0, 3) ? array() : array('groupLimit' => array('n' => 1, 'dir' => 'top', 'other' => (bool)mt_rand(0, 1)))); $T = array(); if ($way === 'cards') { $vo += array('cards' => array('open' => true, 'sent' => array('title' => 'PI', 'big' => 'AMT', 'fields' => array('PI', 'AMT')))); $hide = array_values(array_diff($hide, array(2))); }
        foreach (array(array(), $hide) as $side => $hid) {   // each table with nothing hidden, for what its rows are, and as the layout has it
            $r = $run($Q, $out, $way === 'no layout' ? $grp + array('reportSnippet' => $s) : $lay($Q, $hid, $grp + array('reportSnippet' => $s), 8), $side ? $vo : array_diff_key($vo, array('cards' => 1)), $rows); $tab = array();
            foreach ($way === 'a filter' ? array('') : (strpos($way, 'people') !== false ? array(null, 'ann', 'bob', null) : array(null)) as $who) {   // one after another, as they are sent
                $x = $who === null ? $r : apply_search_filter_via_raw($r, $who === '' ? 'DEPT = Math' : 'OWNER = {USERNAME}', $who === '' ? null : array('username' => $who)); if (!$x['data']) continue;
                if (strpos($way, 'changes') === 0) { $flat = $x['viewMode'] === 'grouped' ? array_merge(...array_values($x['data'])) : $x['data']; $x['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($x['rawData'], $old, array('ID')), array_keys($flat[0]), true); $x['viewMode'] = 'grouped'; }
                unset($x['groupAgg']); $tab[] = array($x['viewMode'] === 'grouped' ? array_merge(...array_values($x['data'])) : $x['data'], $html($x, $s));
            }
            $T[] = $tab;
        }
        foreach ($T[1] as $t => $x) {
            $m = $true = array(); if ($way === 'cards') { foreach (preg_split('~(?=<td valign="top" width="33%")~', $x[1]) as $h) if (preg_match('~>\s*[12]00\s*<~', $h)) $m[] = strpos(str_replace(' ', '', $h), 'color:rgb(4,5,6)') !== false; }
            preg_match_all('~<tbody>(.*?)</tbody>~s', $x[1], $h); preg_match_all('~<tr[^>]*>.*?</tr>~s', implode('', $h[1]), $h); foreach ($way === 'cards' ? array() : $h[0] as $h) if (strpos($h, '<td') && !strpos($h, 'colspan')) $m[] = strpos(str_replace(' ', '', $h), 'color:rgb(4,5,6)') !== false;
            foreach ($T[0][$t][0] as $k => $y) {   // the row as it is, or was, where it is gone from this table
                $r = null; foreach (array_merge($rows, $old) as $z) if ($z['ID'] === $plain($y['ID']) && $z['AMT'] === $plain($y['AMT']) && $z['PART'] === $plain($y['PART']) && $z['DEPT'] === $plain($y['DEPT']) && $z['GRP'] === $plain($y['GRP'] ?? '')) { $r = $z; break; }
                $kept = $GLOBALS['penumbra_notes_kept'] ?? null; $GLOBALS['penumbra_notes_kept'] = null; $true[$k] = trim(strip_tags(execute_email_snippet("count($c)", array($r), array_keys($r), 'standard'))) === '1'; $GLOBALS['penumbra_notes_kept'] = $kept;
            }
            foreach ($true as $k => $w) { $seen[$way] = ($seen[$way] ?? 0) + 1; if ($w) $said[$way] = ($said[$way] ?? 0) + 1; if (count($m) !== count($true) || $m[$k] !== $w) $bad[$way][] = "round $i, table " . ($t + 1) . ', row ' . ($k + 1) . ": $s; hidden " . implode(',', $hide); }
        }
    }
    foreach (array('all', 'cards', 'no layout', 'a filter', 'people', 'changes', 'changes of people') as $way) chk("NW $way: each row is taken as its own notes say", empty($bad[$way]) && ($seen[$way] ?? 0) > 60 && ($said[$way] ?? 0) > 15, count($bad[$way] ?? array()) . ' of ' . ($seen[$way] ?? 0) . ' rows are not, ' . ($said[$way] ?? 0) . ' to be taken; ' . ($bad[$way][0] ?? ''));
    $GLOBALS['DB']['marks'] = $marks; $put($Q['notes']);
    // the next task of the same run: its own notes
    foreach (array(array('A-2', '2'), array('A-5', '5')) as $i => $x) { $put(array(array($x[0], 'budget', '', 'bo', $day))); $s = $rule('Notes = budget'); $g = $mark($html($run($Q, false, $lay($Q, 0, array('reportSnippet' => $s))), $s)); chk('NR-task ' . ($i + 1) . ': a task has its own notes', $g === array(6, array($x[1], $x[1], $x[1])), $J($g)); }
    // private notes: the mail is the same to the letter as if there were none, and no word of theirs is in it
    $open = array_filter($Q['notes'], function ($x) { return empty($x[5]); }); $hushed = array_column(array_diff_key($Q['notes'], $open), 1); $o = array(); $cols = array_keys($Q['rows'][0]);
    foreach (array($Q['notes'], $open) as $i => $notes) { $put($notes); $o[$i] = array(); foreach (array(true, false) as $out) foreach (array('Notes > 0', 'Notes = empty', 'Notes = secret', 'Notes = quiet', 'unseen') as $c) { $s = $rule($c); $r = $run($Q, $out, $lay($Q, 0, array('reportSnippet' => $s))); $o[$i][] = preg_replace('~Data retrieved on: [^.]*~', '', $html($r, $s)) . execute_email_snippet("lookup(ID, $c) count($c)", $Q['rows'], $cols, 'standard'); } }
    chk('NR-private: the mail is as if the private notes were not there', count($hushed) === 4 && count($o[0]) === 10 && $o[0] === $o[1], count(array_diff_assoc($o[0], $o[1])) . ' of ' . count($o[0]) . ' differ'); $put($Q['notes']);
    chk('NR-private-words: ...and no word of theirs is in it', $hushed && !array_filter($o[0], function ($h) use ($hushed) { foreach ($hushed as $w) if (stripos($h, $w) !== false) return true; return false; }));
    // the report's highlight rules: one that names the notes is the page's only, as ever; a bare word reads what people wrote, where the key is hidden too. A column's heading: while a row has it
    foreach (array('plan' => 1, 'unseen' => 0, 'nowhere' => 0) as $c => $w) foreach (array('' => array(), ', the key hidden' => 0) as $k => $hide) { $r = $run($Q, false, $lay($Q, $hide, array('columnHighlights' => array('PI' => array(array('id' => 'h', 'w' => $c, 'css' => 'color: rgb(1, 2, 3)', 'hd' => true)))))); $g = preg_match_all('~<th[^>]*rgb\(1, ?2, ?3\)~', $html($r, '')); chk("NR-highlight-heading$k: $c", $g === $w, $J($g)); }
    foreach (array('' => array(), ', the key hidden' => 0) as $k => $hide) foreach ($Q['highlights'] ?? array() as $x) {
        $h = array('PI' => array(array('id' => 'h', 'w' => $x[0], 'css' => 'color: rgb(1, 2, 3)'), array('id' => 'i', 'w' => $x[0], 'css' => 'background-color: rgb(4, 5, 6)', 'row' => true)));
        $g = $mark($html($run($Q, false, $lay($Q, $hide, array('columnHighlights' => $h))), '')); chk("NR-highlight$k: $x[0]", $g === array(6, array($x[2], $x[2], '')), $J($g) . ' wanted ' . $x[2]);
    }
}

// ================================================================================ the whole row (2026-12-30, hidrow): format(row, STATUS = Open, ..) marked no row of a mail whose layout hides STATUS and STATUS != Open all of them, and in a mail of changes neither knew a cell that changed
if ($on('whole')) {
    // the page is held to the same list (p_aside.js: noterulecut..)
    preg_match('~window\.__NQ = (\{.*?\n      \});\r?\n~s', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $Q = json_decode($m[1] ?? '', true); $FD = $Q['fields'] ?? array(); t_store(array('stage' => $Q['stage'] ?? array())); $Q = $Q['cut'] ?? array('rows' => array(array('AMT' => '')), 'hide' => array(), 'rules' => array(), 'tables' => array(), 'highlights' => array());
    $GLOBALS['DB']['notes'] = array(array('ID' => 1, 'ROW_KEY' => 'A-2', 'NOTE_TEXT' => 'phoned', 'CREATED_BY' => 'jdoe', 'AUTHOR_NAME' => 'jdoe', 'CREATED_AT' => '2026-12-21 09:00:00', 'PARENT_ID' => null, 'ATTACH_NAME' => null, 'NOTE_COL' => null, 'IS_PRIVATE' => null));
    $cols = array_map('strval', array_keys($Q['rows'][0])); $rows = $Q['rows']; $kept = function () { return $GLOBALS['penumbra_notes_kept']['tables'][0]['hid'] ?? null; };
    $run = function ($rows, $hide, $s, $top = array(), $vo = array()) use ($FD) { $c = array_map('strval', array_keys(reset($rows))); $all = array_keys($c); $see = array(); foreach ($all as $i) if (!in_array($c[$i], $hide, true)) $see[] = $i;
        $r = t_run($rows, t_state($FD, $vo + array('journalRowNotes' => true), $top + array('columnOrder' => array_merge($all, array('__JOURNAL_FIELD__stage')), 'visibleColumns' => $see, 'reportSnippet' => $s))); penumbra_sched_notes_col(empty($r['journalToggleResolver']) ? '' : journalResolverNotesNames($r['journalToggleResolver'])); return $r; };
    $html = function ($r, $s, $mail = true) { return generate_report_html($r['data'], $r['viewMode'], 'theme-default', 'T', false, '', $mail, null, '', '', '', null, array(), $r['groupAgg'] ?? null, parse_format_rules($s), parse_rewrite_rules($s)); };
    $rule = function ($x) { return "format(cell, PI, $x[0], color: rgb(1, 2, 3)) format(row, $x[0], background-color: rgb(4, 5, 6))" . (count($x) === 3 ? '' : " rewrite(PI, $x[0], 'N {val}')"); };
    $mark = function ($h, $cards = false) {   // the rows, told by AMT, that a rule took: cell, row, text
        $g = array(array(), array(), array()); $n = 0;
        foreach (preg_split($cards ? '~(?=<td valign="top" width="33%")~' : '~(?=<tr[ >])~', $h) as $x) {
            if (!preg_match('~>\s*(\d)00\s*<~', $x, $m)) continue;
            $n++; $y = str_replace(' ', '', $x); foreach (array(strpos($y, 'color:rgb(1,2,3)') !== false, strpos($y, 'color:rgb(4,5,6)') !== false, preg_match('~>\s*N \S~', $x)) as $i => $is) if ($is) $g[$i][] = $m[1];
        }
        return array($n, array_map(function ($a) { sort($a); return implode(',', $a); }, $g));
    };
    // a mail of the changes since the rows $was, as it is sent
    $since = function ($r, $was) { $flat = $r['viewMode'] === 'grouped' ? array_merge(...array_values($r['data'])) : $r['data']; $r['data'] = penumbra_build_diff_groups(penumbra_compute_snapshot_diff($r['rawData'], array_map(function ($x) { return array_change_key_case($x, CASE_UPPER); }, $was), array('ID')), array_keys(reset($flat)), true); $r['viewMode'] = 'grouped'; unset($r['groupAgg']); return $r; };
    $was = $rows; $was[0]['STATUS'] = 'Shut'; $was[1]['STATUS'] = 'Open'; $was[2]['2025'] = '4'; $was[3]['AWARD NOTES'] = 'call'; $was[4]['ITEMS'] = ''; $was[5]['STATUS'] = 'Open'; $n = 0;
    $cards = array('cards' => array('open' => true, 'sent' => array('title' => 'PI', 'big' => 'AMT', 'fields' => array('AMT', 'PI', 'DEPT'))));
    foreach (array('hidden' => array(), 'hidden, no journal' => array(array(), array('journalEnabled' => false, 'journalRowNotes' => false)), 'hidden, groups' => array(array('groupBy' => 'DEPT')), 'hidden, groups by it' => array(array('groupBy' => 'STATUS')), 'hidden, two levels, sorted' => array(array('groupBy' => 'DEPT,STATUS', 'sortCriteria' => array(array('colIndex' => '2', 'colIdentifier' => null, 'direction' => 'desc')))),
        'hidden, cards' => array(array(), $cards), 'hidden, the attachment' => array(array(), array(), 'pdf'), 'hidden, changes' => array(array(), array(), 'since'), 'shown, changes' => array(array(), array(), 'since', array()), 'hidden, changes, no journal' => array(array(), array('journalEnabled' => false, 'journalRowNotes' => false), 'since'), 'hidden, changes of groups' => array(array('groupBy' => 'DEPT'), array(), 'since')) as $how => $l) {
        foreach (array_merge($Q['rules'], $Q['tables']) as $x) {
            if ($x[0] === 'Stage = Done' && strpos($how, 'no journal')) continue; $s = $rule($x); $r = $run($rows, $l[3] ?? $Q['hide'], $s, $l[0] ?? array(), $l[1] ?? array()); if (($l[2] ?? '') === 'since') $r = $since($r, $was);
            $w = array($x[1], $x[1], $x[2] ?? $x[1]); if (isset($l[3]) && count($x) === 4 && strpos($x[0], '(') === false) $w = array($x[2], $x[2], $x[2]);   // a word is in a cell that shows
            $g = $mark($html($r, $s, ($l[2] ?? '') !== 'pdf'), isset($l[1]['cards'])); $n++; chk("HR $how: $x[0]", $g === array(6, $w), $J($g) . ' wanted ' . $J($w));
        }
    }
    chk('HR-all', $n > 200, "$n tables");
    // the report's highlight rules: a cell, its row, the heading. A hidden column whose name ends in "notes" is not the journal's. (Without the pick list: a word finds a hidden journal column in a mail, as before)
    foreach (array('' => false, ', changes' => true) as $how => $ch) foreach (array_merge($Q['highlights'], array(array('STATUS = nobody', '', ''))) as $x) {
        $r = $run($rows, $Q['hide'], '', array('columnHighlights' => array('PI' => array(array('id' => 'h', 'w' => $x[0], 'css' => 'color: rgb(1, 2, 3)'), array('id' => 'i', 'w' => $x[0], 'css' => 'background-color: rgb(4, 5, 6)', 'row' => true), array('id' => 'k', 'w' => $x[0], 'css' => 'color: rgb(7, 8, 9)', 'hd' => true)))), array('journalFields' => array())); if ($ch) $r = $since($r, $was);
        $h = $html($r, ''); $g = $mark($h); $hd = (bool)preg_match('~<th[^>]*rgb\(7, ?8, ?9\)~', $h); chk("HR-highlight$how: $x[0]", $g === array(6, array($x[2], $x[2], '')) && $hd === ($x[2] !== ''), $J(array($g, $hd)));
    }
    // a changed cell is as it is now, for a word too, and one that a row lost has what it had
    $w3 = array(array('ID' => 'C-1', 'pi' => 'Lee', 'AMT' => '100', 'Status' => 'Shut'), array('ID' => 'C-2', 'pi' => 'Kim', 'AMT' => '200', 'Status' => 'Open'), array('ID' => 'C-4', 'pi' => 'Kim', 'AMT' => '400', 'Status' => 'Shut')); $o3 = $w3; $o3[0]['Status'] = 'Open'; $o3[1]['Status'] = 'Shut'; $o3[2]['pi'] = 'Open'; $o3[] = array('ID' => 'C-3', 'pi' => 'Poe', 'AMT' => '300', 'Status' => 'Open');
    foreach (array('Status = Open' => '2,3', 'Status != Open' => '1,4', 'status = shut' => '1,4', 'Shut' => '1,4', '!= Shut' => '2,3', 'Status = Old' => '', 'Status:copies > 1' => '1,2,3,4', 'pi = Kim and Status = Shut' => '4', 'Shut and pi != Kim' => '1', 'count(Status = Open) = 2' => '1,2,3,4', 'count(Open) = 2' => '1,2,3,4', 'sum(AMT, Status = Shut) = 500' => '1,2,3,4') as $c => $w) foreach (array('' => array(), ', hidden' => array('Status')) as $how => $hide) {
        if ($hide && preg_match('/^(!= |)Shut/', $c)) continue; $s = "format(cell, ID, $c, color: rgb(1, 2, 3)) format(row, $c, background-color: rgb(4, 5, 6))"; $h = $html($since($run($w3, $hide, $s), $o3), $s); $g = $mark($h); chk("HR-now$how: $c", $g === array(4, array($w, $w, '')) && substr_count($h, '[was:]') === ($hide ? 1 : 3), $J($g) . ' wanted ' . $w);
    }
    // ---- what rewrite() writes: a hidden column's text, a changed one's as it is now, but its own cell goes on saying what it was
    $tds = function ($h, $what) { $o = array(); foreach (preg_split('~(?=<tr[ >])~', $h) as $x) if (preg_match('~(?:A|C)-\d~', strip_tags($x), $m) && preg_match($what, $x, $y)) $o[] = $m[0] . ' ' . $y[1]; sort($o); return $o; };
    $s = "rewrite(PI, '<a href=\"x?s={STATUS}&amp;y={2025}\">{val}</a> {PI}')"; $a = $tds($html($run($rows, array(), $s), $s), '~(<a href.*?</td>)~s'); $b = $tds($html($run($rows, $Q['hide'], $s), $s), '~(<a href.*?</td>)~s');
    chk('HR-text: as where they show', count($a) === 6 && $a === $b && strpos($b[0], 's=Open&amp;y=3') !== false, $J($b));
    foreach (array('' => array(), ', hidden' => array('Status')) as $how => $hide) { $s = "rewrite(pi, '({val}) is {STATUS}, was {pi}') rewrite(AMT, '{AMT} {Status}')"; $h = $html($since($run($w3, $hide, $s), $o3), $s); $g = array_map(function ($x) { return trim(preg_replace('/\s+/', ' ', strip_tags($x))); }, $tds($h, '~(\([^()]*\) is .*?</td>)~s'));
        chk("HR-text-now$how", $g === array('C-1 (Lee) is Shut, was Lee', 'C-2 (Kim) is Open, was Kim', 'C-3 (Poe) is Open, was Poe', 'C-4 ([was:] Open[now:] Kim) is Shut, was [was:] Open[now:] Kim') && preg_match('~>\s*200 Open\s*<~', $h), $J($g)); }
    // ---- a color scale and bars in a cell: of hidden columns as where they show, of a changed cell as it is now
    $m = array(); foreach (array(array(3, 9, 1), array(40, 2, 7), array(5, 5, 60), array(18, 0, 4)) as $i => $x) $m[] = array('ID' => 'A-' . ($i + 1), 'pi' => 'Lee', 'q1' => (string)$x[0], 'Q2' => (string)$x[1], 'Q3' => (string)$x[2], 'TAG' => 't'); $m0 = $m; $m0[1]['q1'] = '7'; $m0[2]['Q3'] = '1';
    foreach (array('heatmap(row, Q1)' => 1, 'heatmap(row, Q2, scheme=red)' => 1, 'heatmap(cell, Q1)' => 0, 'heatmap(cell, Q1|Q3, scale=row)' => 0, 'heatmap(cell, Q1|Q3, scale=shared)' => 0, 'sparkline_cell(TAG, Q1|Q2|Q3)' => 1, 'sparkline_cell(TAG, Q1|Q2|Q3, scale=shared)' => 1) as $s => $hid) {
        // a row's part of the mail, from its first cell on: the fill of its row or cells, or the bars' sizes
        $sty = function ($r) use ($html, $s) { $o = array(); foreach (preg_split('~(?=<tr[^>]*>\s*<td[^>]*>\s*A-\d)~', $html($r, $s)) as $x) if (preg_match('~^<tr[^>]*>\s*<td[^>]*>\s*(A-\d)~', $x, $m)) { preg_match_all($s[0] === 'h' ? '~background-color: ?#?[^;"\']+~' : '~(?<![\w-])(?:height|width) ?[:=] ?["\']?[\d.]+~i', $s[0] === 'h' ? strstr($x, '>', true) : preg_replace('~</tbody>.*~s', '', $x), $y); $o[] = $m[1] . ' ' . implode(' ', $y[0]); } sort($o); return $o; };
        $a = $sty($run($m, array(), $s)); if ($hid) { $b = $sty($run($m, array('q1', 'Q2', 'Q3'), $s)); chk("HR-colors, hidden: $s", count(array_unique(array_map(function ($x) { return substr($x, 4); }, $a))) > 2 && $a === $b, $J(array($a, $b))); }
        $b = $sty($since($run($m, $hid ? array('q1', 'Q2', 'Q3') : array(), $s), $m0));
        if (strpos($s, 'heatmap(cell') !== 0) chk("HR-colors, changes: $s", $a === $b, $J(array($a, $b))); else { $c1 = $html($since($run($m, array(), $s), $m0), $s); $c0 = $html($run($m, array(), $s), $s); $in = function ($h, $v) { return preg_match('~<td[^>]*background-color: ?([^;"\']+)[^>]*>(?:(?!</td>).)*(?<!\d)' . $v . '(?!\d)(?:(?!</td>).)*</td>~s', $h, $m) ? $m[1] : null; }; chk("HR-colors, changes: $s", $in($c0, 40) !== null && $in($c0, 40) === $in($c1, 40), $J(array($in($c0, 40), $in($c1, 40)))); }
    }
    // ---- what is kept of the rows: the hidden columns that a rule names, all of them for a word that is looked for in them, nothing where no rule asks
    foreach (array('format(row, AMT > 300, color: red)' => null, 'format(row, Open or DEPT = Math, color: red)' => null, 'format(row, STATUS = Open, color: red)' => array('STATUS'), "rewrite(PI, STATUS = Open, '{2025}')" => array('2025', 'STATUS'), "rewrite(PI, 'the STATUS')" => null, "rewrite(PI, Open, 'x')" => $Q['hide'], 'format(row, count(Open) > 1, color: red)' => $Q['hide'], 'format(row, count(DEPT = Math) > 1, color: red)' => null, 'format(row, sum(2025, DEPT = Math) > 1, color: red)' => array('2025'), 'format(row, sum(AMT, Open) > 1, color: red)' => $Q['hide'],
        'sparkline_cell(PI, 2025|AMT)' => array('2025'), 'heatmap(row, 2025)' => array('2025'), 'format(row, QTY > 3, color: red)' => array('ITEMS'), 'format(row, STATUSES = Open, color: red)' => null) as $s => $w) { $run($rows, $Q['hide'], $s, array(), array('journalEnabled' => false, 'journalRowNotes' => false)); $g = $kept(); if ($g !== null) { $g = array_values($g); sort($g, SORT_STRING); } if ($w) sort($w, SORT_STRING); chk("HR-kept: $s", $g === $w, $J($g)); }
    $x = parse_rewrite_rules("rewrite(ID, Open, 'x')"); $x = array_merge($x, parse_format_rules('format(row, STATUS = Open, color: red)')); $n = array_merge($cols, range('a', 'z')); $g = array(); foreach (array(3, 100000) as $i) $g[] = function_exists('penumbra_rules_names') ? count(penumbra_rules_names($x, $n, array_fill(0, $i, $rows[0]), array())) : null;
    chk('HR-limit: a word in millions of hidden cells is not looked for, a named column is read', $g === array(count($n), 1), $J($g));
    // ---- a table inside a hidden cell: a column of it with a slash or an accent in its name, and one that the first 200 rows do not have
    $x = array(); for ($i = 1; $i <= 208; $i++) $x[] = array('ID' => "D-$i", 'AMT' => $i > 200 && $i < 208 ? ($i - 200) . '00' : 'n', 'KIT' => $i < 204 ? '' : '@@JSON' . json_encode(array(array('Q1/Q2' => $i % 2 ? 'u' : 'w', 'Rôle' => $i % 2 ? 'v' : 'x'))));
    foreach (array('{Q1/Q2} = u' => '5,7', 'Rôle = x' => '4,6', 'Rôle != x' => '1,2,3,5,7') as $c => $w) foreach (array('shown' => array(), 'hidden' => array('KIT')) as $how => $hide) { $s = "format(row, $c, background-color: rgb(4, 5, 6))"; $g = $mark($html($run($x, $hide, $s), $s)); chk("HR-inside, $how: $c", $g[1][1] === $w, $J($g)); }
    // ...with a very long text in it; and one that only a row has which left the report, in a mail of changes
    $kit = function ($v, $more = '') { return '@@JSON' . json_encode(array(array('MEMO' => $more, 'KW' => $v))); }; $s = 'format(row, KW = a, background-color: rgb(4, 5, 6))';
    $x = array(array('ID' => 'L-1', 'AMT' => '100', 'KIT' => $kit('a', str_repeat('long text ', 12000))), array('ID' => 'L-2', 'AMT' => '200', 'KIT' => $kit('b', str_repeat('long text ', 12000))));
    foreach (array('shown' => array(), 'hidden' => array('KIT')) as $how => $hide) { $g = $mark($html($run($x, $hide, $s), $s)); chk("HR-inside, a long text, $how", $g[1][1] === '1', $J($g)); }
    $x = array(array('ID' => 'L-1', 'AMT' => '100', 'Kit' => ''), array('ID' => 'L-2', 'AMT' => '200', 'Kit' => '')); $y = $x; $y[] = array('ID' => 'L-3', 'AMT' => '300', 'Kit' => $kit('a'));
    foreach (array('shown' => array(), 'hidden' => array('Kit')) as $how => $hide) { $g = $mark($html($since($run($x, $hide, $s), $y), $s)); chk("HR-inside, a removed row's, $how", $g[1][1] === '3', $J($g)); }
    // ---- one person's rows look like another's, and only hers have a table in the hidden cell: he does not get her marks
    $x = array(array('ID' => 'M-1', 'OWNER' => 'ann', 'AMT' => '100', 'KIT' => $kit('a')), array('ID' => 'M-2', 'OWNER' => 'bob', 'AMT' => '100', 'KIT' => ''));
    foreach (array('KW = a' => array('1', '', '1'), 'KW != a' => array('', '1', '')) as $c => $w) { $s = "format(row, $c, background-color: rgb(4, 5, 6))"; $r = $run($x, array('ID', 'OWNER', 'KIT'), $s, array(), array('journalEnabled' => false, 'journalRowNotes' => false)); $g = array(); foreach (array('ann', 'bob', 'ann') as $u) $g[] = $mark($html(apply_search_filter_via_raw($r, "OWNER = $u", array('username' => $u)), $s))[1][1]; chk("HR-people: $c", $g === $w, $J($g)); }
    // ---- Status beside STATUS: a name is the last one's, as on the page
    $x = array(array('ID' => 'T-1', 'Status' => 'Open', 'STATUS' => 'Shut', 'AMT' => '100'), array('ID' => 'T-2', 'Status' => 'Shut', 'STATUS' => 'Open', 'AMT' => '200')); $s = 'format(row, STATUS = Open, background-color: rgb(4, 5, 6))';
    foreach (array('none' => array(), 'the first' => array('Status'), 'the last' => array('STATUS')) as $how => $hide) { $g = $mark($html($run($x, $hide, $s), $s)); chk("HR-twins, hidden: $how", $g[1][1] === '2', $J($g)); }
    // ---- big reports have to fit: rows that read alike share an entry, of big tables the last alone is kept, and the rows are copied only for a rule that reads all of them, up to 2,000,000 cells
    $r = $run($rows, $Q['hide'], $rule(array('STATUS = Open', ''))); penumbra_sched_notes_of($r['data'], false); $copy = function ($rule, $rows) { try { $x = penumbra_noted_rows($rows, $rule[0] === 'r' || $rule[0] === 's' ? parse_rewrite_rules($rule) : parse_format_rules($rule)); } catch (Error $e) { return 'not there'; } return $x !== $rows; };
    foreach (array('format(row, STATUS = Open, color: red)' => false, 'format(row, count(STATUS = Open) > 1, color: red)' => true, 'format(row, STATUS:copies > 1, color: red)' => true, 'heatmap(row, AMT)' => true, "rewrite(PI, STATUS = Open, 'x')" => false) as $s => $w) { $g = $copy($s, $r['data']); chk("HR-big, copied: $s", $g === $w, $J($g)); }
    foreach (array('sparkline_cell(PI, 2025|AMT)' => false, 'sparkline_cell(PI, 2025|AMT, scale=shared)' => true) as $s => $w) { $g = $copy($s, $r['data']); chk("HR-big, copied: $s", $g === $w, $J($g)); }
    $big = array_fill(0, 100000, array_fill_keys(range(1, 31), 'x')); $g = $copy('format(row, count(STATUS = Open) > 1, color: red)', $big); chk('HR-big, not copied: 3,100,000 cells', $g === false, $J($g));
    $few = array(array('a' => '1')); $kn = array(array(array(), array())); $GLOBALS['penumbra_notes_kept']['tables'] = array(); $g = array(); foreach (array($few, $few, $few, $few, $few, $big, $few) as $x) { penumbra_sched_notes_add(array($x), array(count($x) === 1 ? $kn : array_fill(0, 100000, $kn[0])), array()); $g[] = count($GLOBALS['penumbra_notes_kept']['tables']); } chk('HR-big, kept: four small tables, of big ones the last', $g === array(1, 2, 3, 4, 4, 1, 1), $J($g)); $big = $x = null;
    $m0 = memory_get_usage(); try { $x = penumbra_sched_notes_list(null, array_fill(0, 20000, $rows[0]), array('STATUS', '2025', 'ITEMS')); } catch (Error $e) { $x = array(); } $g = memory_get_usage() - $m0; chk('HR-big, shared: 20,000 rows that read alike', count($x) === 20000 && $g < 2000000 && $x[19999][1]['STATUS'] === 'Open', $g); $x = null;
    // nothing of it is in a row that goes out, and a report after it has none of its columns
    $r = $run($rows, $Q['hide'], $rule(array('STATUS = Open', ''))); $h = $html($r, $rule(array('STATUS = Open', ''))); chk('HR-clean: no hidden cell goes out', strpos(serialize($r['data']), 'Shut') === false && strpos(serialize($r['data']), "\0PNB") === false && strpos($h, 'Shut') === false && strpos($h, 'PNB') === false, substr(serialize($r['data']), 0, 300));
    $x = array_map(function ($r) { return array('ID' => $r['ID'], 'PI' => $r['PI'], 'AMT' => $r['AMT']); }, $rows); $s = $rule(array('STATUS = Open', '')); $run($rows, $Q['hide'], $s); $g = $mark($html($run($x, array(), $s), $s)); chk('HR-next: the next report has no STATUS', $g === array(6, array('', '', '')), $J($g));
}

// ================================================================================ a group named by an HTML cell of several lines: as on the page's band and in ?json=1
if ($on('names')) {
    $v = array('@@HTML<b>Dept</b><br>Room 5', '@@HTML<b>Dept</b><br/>Room 5', '@@HTML<div>Unit A</div><div>Unit B</div>', "@@HTML<div>Unit C</div>\n  <div>Unit D &amp; E</div>", '@@HTML<a href="x">A-1</a>', '@@HTML<p>P</p>', '@@HTML<br>', "Two\nlines", 'R&amp;D');
    $rows = array(); foreach ($v as $i => $x) $rows[] = array('ID' => 'P-' . $i, 'T' => $x, 'AMT' => '$1.00');
    $st = array('columnOrder' => array('#', 0, 1, 2), 'visibleColumns' => array('#', 0, 1, 2), 'groupBy' => 'T', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum'));
    $r = t_run($rows, $st); $k = array_map('strval', array_keys($r['data']));
    sort($k, SORT_STRING);   // the names alone: their order is no matter here
    chk('GN names: each line break and the end of a block is a space', $k === array('A-1', 'Dept Room 5', 'P', 'R&amp;D', "Two\nlines", 'Unit A Unit B', 'Unit C Unit D &amp; E', '[Blank]') && count($r['data']['Dept Room 5']) === 2, $J($k));
    $h = t_email($r); chk('GN mail: ...and in the mail', strpos($h, 'Dept Room 5 <span') !== false && strpos($h, 'Unit C Unit D &amp; E <span') !== false && strpos($h, 'DeptRoom') === false, substr(strip_tags($h), 0, 300));
    $st['groupBy'] = 'AMT,T'; $r = t_run($rows, $st); $k = implode(' / ', array_map('strval', array_keys($r['data']))); chk('GN second level', strpos($k, 'Dept Room 5') !== false && strpos($k, 'Unit A Unit B') !== false && strpos($k, 'DeptRoom') === false, $k);
}
// ================================================================================ the groups of an ordinary column by name, in the page's order (item 8, 2026-12-25)
if ($on('order')) {
    // as the page has them: signs first, [Blank] among them, numbers by their value (2026-12-26, grpnum), capitals and accents without a say
    $names = array('(none)', '', '9', '10', '$200', '$1,000', '2024', 'art', 'Biology', 'Élan', 'Item 9', 'Item 10', 'Law', 'O&#039;Brien', 'R&amp;D', 'Zoology'); $mix = $names; mt_srand(8); shuffle($mix);
    $rows = array(); foreach ($mix as $i => $n) $rows[] = array('ID' => 'P-' . $i, 'DEPT' => $n, 'PI' => $i % 2 ? 'Kim' : 'Lee', 'NEST' => '@@JSON[{"SITE":' . json_encode($n) . '}]');
    $st = function ($gb, $more = array()) { return array_merge(array('columnOrder' => array('#', 0, 1, 2, 3), 'visibleColumns' => array('#', 0, 1, 2, 3), 'groupBy' => $gb), $more); };
    $keys = function ($r) { return array_map('strval', array_keys($r['data'])); };
    $want = array_map(function ($n) { return $n === '' ? '[Blank]' : $n; }, $names);
    chk('GO-names: the bands in the order of the page', ($g = $keys(t_run($rows, $st('DEPT')))) === $want, $J($g));
    chk('GO-desc: ...and turned round for Z to A', ($g = $keys(t_run($rows, $st('DEPT', array('groupSort' => array('key' => 'label', 'dir' => 'desc')))))) === array_reverse($want), $J($g));
    chk('GO-first: the first three groups are the page\'s', ($g = $keys(t_run($rows, $st('DEPT', array('groupLimit' => array('n' => 3, 'dir' => 'top', 'other' => false, 'minRows' => 0)))))) === array_slice($want, 0, 3), $J($g));
    chk('GO-nested: a nested table\'s column too', ($g = $keys(t_run($rows, $st('SITE')))) === array_map(function ($n) { return html_entity_decode($n, ENT_QUOTES, 'UTF-8'); }, $want) || $g === $want, $J($g));
    // under another level as two cells are compared: numbers by their value, "Item 9" before "Item 10"
    $in = array('N/A', '(none)', '[Blank]', '9', '10', '$200', '$1,000', '2024', 'art', 'Biology', 'Élan', 'Item 9', 'Item 10', 'Law', 'O&#039;Brien', 'R&amp;D', 'Zoology');
    $rows[] = array('ID' => 'P-x', 'DEPT' => 'N/A', 'PI' => 'Lee', 'NEST' => '@@JSON[]'); foreach ($rows as $i => $r) $rows[$i]['PI'] = 'Lee';
    $g = array_map(function ($k) { return preg_replace('/^Lee > /', '', $k); }, $keys(t_run($rows, $st('PI,DEPT'))));
    chk('GO-under: a level under it by value', $g === $in, $J($g));
    chk('GO-custom: a custom order as ever', array_slice($keys(t_run($rows, $st('DEPT', array('customSortOrders' => array('DEPT' => array('values' => array('Law', 'art'))))))), 0, 2) === array('Law', 'art'));
    // the names the page is held to (p_aside.js GNL), one row each: by name, and by count, where all are equal
    preg_match('~var GNL = (\[.*?\]);\r?\n~', (string)file_get_contents(__DIR__ . '/p_aside.js'), $m); $gnl = array_map(function ($n) { return htmlspecialchars($n, ENT_QUOTES, 'UTF-8'); }, json_decode($m[1] ?? '', true) ?: array());
    $mix = $gnl; shuffle($mix); $rows = array(); foreach ($mix as $i => $n) $rows[] = array('ID' => 'P-' . $i, 'DEPT' => $n === '[Blank]' ? '' : $n, 'PI' => 'Lee', 'NEST' => '');
    $first = function ($a, $b) { foreach ($a as $i => $x) if (($b[$i] ?? null) !== $x) return $i . ': ' . $x . ', wanted ' . ($b[$i] ?? 'none'); return count($a) . ' names'; };
    chk('GV-mail: ' . count($gnl) . ' names, numbers by their value', count($gnl) > 80 && ($g = $keys(t_run($rows, $st('DEPT')))) === $gnl, $first($g ?? array(), $gnl));
    foreach (array('asc', 'desc') as $dir) chk('GV-mail-ties-' . $dir . ': groups with the same count by name', ($g = $keys(t_run($rows, $st('DEPT', array('groupSort' => array('key' => 'count', 'dir' => $dir)))))) === $gnl, $first($g, $gnl));
}
echo 'TOTAL pass=', $GLOBALS['pass'], ' fail=', $GLOBALS['fail'], "\n";
