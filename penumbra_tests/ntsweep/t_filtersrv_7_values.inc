<?php
// ---- the second reader's checks (defs-1, table-3, outputs-4) ----
// defs-1: a CONDITION by the bare name reads the journal's column; a VALUE taken by it is still the nested table's, as it was saved. The
// rows of a skip condition carry no journal column, and "sum(PCT) = 45" could not be read at all then: the task went out.
clean();
$FV = array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Not started'), array('id' => 'o3', 'label' => 'Done'))), array('key' => 'pct', 'type' => 'text', 'label' => 'Pct'));
$RV = array(array('ID' => 'P-1', 'AMT' => '1', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[{"PT_ID":"1","STATUS":"Awarded","PCT":"10"},{"PT_ID":"4","STATUS":"Closed","PCT":"5"}]'),
    array('ID' => 'P-2', 'AMT' => '10', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'AMT' => '100', 'DEPT' => 'B', 'ACTIVE' => '@@JSON[{"PT_ID":"2","STATUS":"Done","PCT":"30"}]'));
store(array('status' => array('P-1' => 'o3', 'P-2' => 'o3'), 'pct' => array('P-1' => '7')));
$SV = st($FV); $S0 = array('viewOptions' => array());
foreach (array('sum' => 'sum(PCT) = 45', 'avg' => 'avg(PCT) = 15', 'max' => 'max(PCT) = 30', 'min' => 'min(PCT) = 5', 'median' => 'median(PCT) = 10', 'stddev' => 'stddev(PCT) > 13', 'rank' => 'rank(1, PCT) = 30', 'percentile' => 'percentile(50, PCT) = 10',
    'distinct' => 'distinct(STATUS) = 3', 'mode' => 'mode(STATUS) = Awarded', 'lookup' => 'lookup(STATUS, ID = P-3) = Done', 'itself' => 'sum(PCT, PCT > 9) = 40', 'parent' => 'sum(PCT, DEPT = A) = 15', 'sub' => 'sum(PCT, PT_ID = 1) = 10', 'two' => 'calc(sum(PCT) + sum(AMT)) = 156') as $k => $c) {
    ck("D1-v-$k", skip_($RV, $SV, $c), true);
    ck("D1-v0-$k", skip_($RV, $S0, $c), true);   // the same report without the journal
}
ck('D1-v-cond', skip_($RV, $SV, 'sum(AMT, STATUS = Done) = 11'), true);     // the condition is the journal's: P-1 and P-2
ck('D1-v-mixed', skip_($RV, $SV, 'sum(PCT, STATUS = Done) = 15'), true);    // ...and the value of those rows the nested one's
ck('D1-v-qualified', skip_($RV, $SV, 'sum(ACTIVE.PCT) = 45'), true);
ck('D1-v-unknown', skip_($RV, $SV, 'sum(NOPE) = 0'), null);
ck('D1-v-journalonly', skip_($RV, st(array_merge($FV, array(array('key' => 'say', 'type' => 'text', 'label' => 'Say')))), 'sum(Say) = 0'), null);   // a journal column no nested table has: no value, as ever
// an aggregate in a highlight rule reads its rows by the same function: with the journal's column left out of the layout, the nested one's
$bodyRaw = function ($rows, $state, $t) { $r = run($rows, $state); return trim(html_entity_decode(strip_tags(execute_email_snippet($t, $r['rawData'], array_keys($r['rawData'][0]), 'standard', array(), array(), true)), ENT_QUOTES, 'UTF-8')); };
ck('D1-v-body', $bodyRaw($RV, $SV, 'sum(PCT) and distinct(STATUS) and count(STATUS = Done)'), '45 and 3 and 2');
ck('D1-v-body0', $bodyRaw($RV, $S0, 'sum(PCT) and distinct(STATUS) and count(STATUS = Done)'), '45 and 3 and 1');
// two nested tables that both have the name: both are read, as before
$RV2 = array(); foreach ($RV as $i => $r) { $r['PAST'] = $i === 1 ? '@@JSON[{"NO":"9","STATUS":"Withdrawn"}]' : '@@JSON[]'; $RV2[] = $r; }
ck('D1-v-twotables', skip_($RV2, $SV, 'distinct(STATUS) = 4'), true);
ck('D1-v0-twotables', skip_($RV2, $S0, 'distinct(STATUS) = 4'), true);
// a band's summary by a name that both have is the report's own column's, with a filter and without (it was the nested one's until a filter had asked)
$bandsOf = function ($r) { $t = preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(preg_replace('~<style.*?</style>~s', '', email($r))), ENT_QUOTES, 'UTF-8')); preg_match_all('~(?:Sum|Count|Max) of [A-Z.]+: *([\d,.]+)~', $t, $m); return implode(' ', $m[1]); };
foreach (array('sum' => '7', 'max' => '7', 'count' => '1 0') as $ty => $want) {
    $GV = array_merge($SV, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => 'PCT', 'type' => $ty)));
    ck("D1-band-$ty", $bandsOf(run($RV, $GV)), $want);
    ck("D1-band-$ty-filter", $bandsOf(apply_search_filter_via_raw(run($RV, $GV), 'AMT > 0')), $want);
}
$GV = array_merge($SV, array('groupBy' => 'Status', 'groupAgg' => array('column' => 'PCT', 'type' => 'sum')));
ck('D1-band-by', $bandsOf(run($RV, $GV)), '7');
$GV['groupAgg'] = array('column' => 'ACTIVE.PCT', 'type' => 'sum'); $GV['groupBy'] = 'DEPT';
ck('D1-band-sub', $bandsOf(run($RV, $GV)), '15 30');
$GV = array('viewOptions' => array(), 'groupBy' => 'DEPT', 'groupAgg' => array('column' => 'PCT', 'type' => 'sum'));
ck('D1-band-nojournal', $bandsOf(run($RV, $GV)), '15 30');
$RV3 = array(); foreach ($RV as $i => $r) { $r['PCT'] = $i === 0 ? '7' : ''; $RV3[] = $r; }   // a column of the data by that name: as the page
ck('D1-band-data', $bandsOf(run($RV3, $GV)), '7');
$RV4 = array(); foreach ($RV as $r) { $r['PCT'] = str_replace('"PT_ID"', '"NO"', $r['ACTIVE']); unset($r['ACTIVE']); $RV4[] = $r; }   // a nested column with a sub-column of its own name
ck('D1-band-ownname', $bandsOf(run($RV4, $GV)), '15 30');

// table-3: a name with an apostrophe in it, now or old, on the right of a comparison
clean();
$FA = array(array('key' => 'rev', 'type' => 'text', 'label' => "Dean's pick", 'oldLabels' => array("PI's reviewer", 'Pick')));
$RA = array(array('ID' => 'R1', 'PI_NAME' => 'Lee, Ann', 'AMT' => '1', 'DEPT' => 'A', 'FLAGNO' => '1'), array('ID' => 'R2', 'PI_NAME' => 'Lee, Ann', 'AMT' => '10', 'DEPT' => 'A', 'FLAGNO' => '0'), array('ID' => 'R3', 'PI_NAME' => 'Smith, Jo', 'AMT' => '100', 'DEPT' => 'B', 'FLAGNO' => '1'));
store(array('rev' => array('R1' => 'Lee, Ann', 'R2' => 'Smith, Jo'))); marks(array('ok' => array('R1')));
$SA = st($FA, array('journalToggles' => array(array('key' => 'ok', 'label' => "Dean's OK", 'oldLabels' => array("Chair's OK")))));
foreach (array('now' => array("{PI_NAME} = {Dean's pick}", 'R1', 'A=1  B=0  Grand Total=1'), 'old' => array("{PI_NAME} = {PI's reviewer}", 'R1', 'A=1  B=0  Grand Total=1'), 'oldne' => array("{PI_NAME} != {PI's reviewer}", 'R2 R3', 'A=10  B=100  Grand Total=110'),
    'oldplain' => array('{PI_NAME} = {Pick}', 'R1', 'A=1  B=0  Grand Total=1'), 'toggle' => array("{FLAGNO} = {Chair's OK}", 'R1 R2', 'A=11  B=0  Grand Total=11'), 'quoted' => array('{PI_NAME} = {"Pick"}', 'R1', 'A=1  B=0  Grand Total=1')) as $k => $q) {
    foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $l => $fn) ck("T3-$l-apos-$k", $fn($RA, $SA, $q[0]), $q[1]);
    ck("T3-hl-apos-$k", hl($RA, $SA, $q[0]), $q[1]);
    ck("T3-count-apos-$k", (string)cnt($RA, $SA, $q[0]), (string)count(explode(' ', $q[1])));
    ck("T3-pivot-apos-$k", pv($RA, $SA, $q[0]), $q[2]);
}
ck('T3-skip-apos', skip_($RA, $SA, 'count({PI_NAME} = {Pick}) = 1'), true);

// outputs-4: what is printed is not a condition, whatever it says; and where there is no row there is no note
clean();
$RT = array(array('ID' => 'P-1', 'AMT' => '1', 'TITLE' => 'a', 'AWARD NOTES' => 'late')); $ST = st(array(array('key' => 'say', 'type' => 'text', 'label' => 'Say')), array('journalRowNotes' => false));
foreach (array('value' => array('case(1 = 1, "Notes contains the budget", "x")', 'Notes contains the budget'), 'default' => array('case(1 = 2, "a", "Notes = 5")', 'Notes = 5'), 'even' => array('case(1 = 2, "a", 1 = 1, "Notes > 0")', 'Notes > 0'), 'ticks' => array('case(1 = 1, `Notes contains the budget`, `x`)', 'Notes contains the budget'),
    'string' => array('string(replace, "Notes contains x", "x", "y")', 'Notes contains y'), 'cond' => array('case(Notes = late, "yes", "no")', 'NaN'), 'cond2' => array('case(1 = 2, "a", Notes = late, "yes", "no")', 'NaN'), 'data' => array('case(AWARD NOTES = late, "yes", "no")', 'yes'),
    'lookup' => array('lookup(TITLE, Notes = late)', 'NaN')) as $k => $q) {
    ck("O4-text-$k", $bodyRaw($RT, $ST, $q[0]), $q[1]);
}
$norow = function ($c) { return evaluate_custom_condition($c, array(), array(), 'standard', array()); };
ck('O4-norow-data', $norow('count(AWARD NOTES = late) = 0'), true);
ck('O4-norow-notes', $norow('count(Notes > 0) = 0'), true);
ck('O4-norow-any', $norow('count(TITLE = a) = 0'), true);
