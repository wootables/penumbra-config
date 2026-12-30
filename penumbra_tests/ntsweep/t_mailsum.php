<?php
// What a mail says of its rows (2026-12-25, setaside): a group's summary of a column the layout hides, a total of a column that has "$" in some of its values, a report
// saved sorted by "#", a call's result in another call, and what a snippet takes for a quote. php t_mailsum.php MIRROR BUILD [part]    parts: bands money sort amounts quotes rewrite names order
$PART = isset($argv[3]) ? $argv[3] : '';
define('PENUMBRA_VIS_MAX_ROWS_HARD', 50);   // (2026-12-26, quotefix) so that 51 rows are too many for the page that draws a mail's charts
require __DIR__ . '/boot_sched.php';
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
