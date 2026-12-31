<?php
// patch_ints.py and patch_opts.py on the server (2026-12-23, ntsweep): php_ t_ints.php <build>. Runs on t_filtersrv.php's own mirror and database.
//   NN  the journal's Notes beside a nested table's NOTES          OP  a period, a range, :copies under a column's old name
//   PC  period conditions in a send's rules, count(), lookup(), skip conditions, pivot filters      IN  internal names in a filter
//   DS  &describe=1      UR  a period on a column the run could not read      EM  an option once called Empty, //Old name//
//   AP  a name with an apostrophe or parentheses in an e-mail's text and a skip condition      GO  grouped by an old name a nested column has
//   NV  a value by a nested column's plain name in an e-mail's text, a journal column having the name too
//   SK  a skip condition's parentheses, apostrophes and calls      SC  every other one      FL  the report's flags, read again      CL  what the last recipient's run could not read      PN  a nested column's own name after a rename      CE  "contains 'empty'"
$argv = array('t_filtersrv.php', $argv[1], '~none');
$FSRV = is_file(__DIR__ . '/t_filtersrv.php') ? __DIR__ : __DIR__ . '/../ag/filtersrv';
$t = file_get_contents($FSRV . '/t_filtersrv.php'); $t = str_replace('__DIR__', var_export($FSRV, true), substr($t, 5, strpos($t, 'foreach (glob(__DIR__') - 5));
// ...with the runner's own lines for a send's grouping, not the bench's copy of them (GO)
$old = "if (\$res && !empty(\$state['groupBy'])) \$state['groupBy'] = penumbra_sched_toggle_group_by(\$state['groupBy'], \$res);";
if (substr_count($t, $old) !== 1) { echo "BUG  t_filtersrv.php's run() changed\nTOTAL pass=0 fail=1\n"; exit(1); }
$t = str_replace($old, '$journal_toggle_resolver = $res; eval($GLOBALS["GB_LINES"]);', $t);
$src = str_replace("\r", '', file_get_contents($argv[1] . '/schedule_runner.php')); $mj = str_replace("\r", '', file_get_contents($argv[1] . '/manage_journal.php'));
$a = strpos($src, "        if (\$journal_toggle_resolver && !empty(\$state['groupBy'])) {"); $b = strpos($src, "        if (\$journal_toggle_resolver) \$state = penumbra_sched_toggle_summaries", (int)$a);
if ($a === false || $b === false) { echo "BUG  the runner's grouping lines are not found\nTOTAL pass=0 fail=1\n"; exit(1); }
$GLOBALS['GB_LINES'] = substr($src, $a, $b - $a);
eval($t);
$GLOBALS['ONLY'] = array();
$all3 = function ($id, $R, $S, $q, $want) { ck($id . ' ' . $q, array(flt($R, $S, $q), api($R, $S, $q), send($R, $S, $q)), array($want, $want, $want)); };

// ---- NN ----
clean();
$R = array(array('ID' => 'P-1', 'AMT' => '1', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[{"PT_ID":"1","NOTES":"alpha"}]'),
    array('ID' => 'P-2', 'AMT' => '10', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'AMT' => '100', 'DEPT' => 'B', 'ACTIVE' => '@@JSON[{"PT_ID":"2","NOTES":"gamma"}]'));
notes(array('P-1' => 'budget is late', 'P-2' => 'alpha is late'));
$S = st(array(), array('journalRowNotes' => true, 'journalNotesExport' => true));
foreach (array('Notes contains late' => 'P-1 P-2', 'Notes contains alpha' => 'P-2', 'Notes > 0' => 'P-1 P-2', 'Notes = empty' => 'P-3', 'ACTIVE.NOTES contains alpha' => 'P-1') as $q => $w) $all3('NN', $R, $S, $q, $w);
$S2 = st(array(), array('journalRowNotes' => true));
foreach (array('Notes contains late' => 'P-1 P-2', 'Notes contains alpha' => 'P-2', 'ACTIVE.NOTES contains alpha' => 'P-1') as $q => $w) ck('NN hidden ' . $q, array(flt($R, $S2, $q), send($R, $S2, $q)), array($w, $w));

// ---- OP ----
clean(); notes(array());
$F = array(array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline')), array('key' => 'step', 'type' => 'text', 'label' => 'Step', 'oldLabels' => array('Todo')));
$R = array(array('ID' => 'R1', 'AMT' => '1', 'DEPT' => 'A'), array('ID' => 'R2', 'AMT' => '2', 'DEPT' => 'A'), array('ID' => 'R3', 'AMT' => '4', 'DEPT' => 'B'));
store(array('due' => array('R1' => '2026-05-01', 'R2' => '2027-05-01'), 'step' => array('R1' => 'call', 'R2' => 'call', 'R3' => 'mail')));
$S = st($F);
foreach (array('Due:year = 2026' => 'R1', 'Deadline:year = 2026' => 'R1', "{Deadline:ym} = 'May 2027'" => 'R2', 'Deadline:fy >= FY26 and <= FY27' => 'R1 R2', 'Step:copies > 1' => 'R1 R2', 'Todo:copies > 1' => 'R1 R2', 'Todo:copies = 1' => 'R3', 'Todo = call' => 'R1 R2') as $q => $w) {
    $all3('OP', $R, $S, $q, $w);
    ck('OP rules ' . $q, array(hl($R, $S, $q), cnt($R, $S, $q), skip_($R, $S, 'count(' . $q . ') = ' . count(explode(' ', $w)))), array($w, (string)count(explode(' ', $w)), true));
}
// ...and in a task the browser's own filter text names it by its internal name
foreach (array('{__JOURNAL_FIELD__due} = "2026-05-01"' => 'R1', "{__JOURNAL_FIELD__due:ym} = 'May 2027'" => 'R2', '{__JOURNAL_FIELD__step} = call' => 'R1 R2', '{__JOURNAL_FIELD__step} != call' => 'R3', '{__JOURNAL_FIELD__step:copies} > 1' => 'R1 R2') as $q => $w) $all3('IN', $R, $S, $q, $w);
$RD = array(array('ID' => 'R1', 'STEP' => 'own', 'DEPT' => 'A'), array('ID' => 'R2', 'STEP' => 'other', 'DEPT' => 'A'));   // a data column has the name: the braces' name is the journal's
$all3('IN', $RD, $S, '{__JOURNAL_FIELD__step} = call', 'R1 R2'); $all3('IN', $RD, $S, 'STEP = own', 'R1');
marks(array('flag' => array('R2')));
$ST = st($F, array('journalToggles' => array(array('key' => 'flag', 'label' => 'Flag')), 'journalToggleWho' => true));
foreach (array('{__JOURNAL_TOGGLE__flag} = 1' => 'R2', '{__JOURNAL_BY__flag} = lee' => 'R2', '{__JOURNAL_FIELD__step} = mail' => 'R3') as $q => $w) $all3('IN', $R, $ST, $q, $w);

// ---- PC: a data column, no journal ----
clean(); store(array()); marks(array()); notes(array()); $S = st(array(), array());
$R = array(array('ID' => 'R1', 'END_DATE' => '2026-05-01', 'AMT' => '50', 'DEPT' => 'A', 'PI' => 'Jones, Jacob; Smith, Ann', 'AWARD' => 'A-1'),
    array('ID' => 'R2', 'END_DATE' => '2027-05-01', 'AMT' => '1500', 'DEPT' => 'A', 'PI' => 'Smith, Ann', 'AWARD' => 'A-2'),
    array('ID' => 'R3', 'END_DATE' => '', 'AMT' => '3000', 'DEPT' => 'B', 'PI' => 'Jones', 'AWARD' => 'A-1'),
    array('ID' => 'R4', 'END_DATE' => '2025-12-31', 'AMT' => '9000', 'DEPT' => 'B', 'PI' => '', 'AWARD' => ''));
foreach (array('END_DATE:year = 2026' => 'R1', 'END_DATE:fy = FY26' => 'R1 R4', '{END_DATE:ym} = "May 2026"' => 'R1', "'END_DATE:ym' = 'May 2026'" => 'R1', 'END_DATE:year = empty' => 'R3', "PI:dsemi = 'Jones, Jacob'" => 'R1', "PI:dsemi 'Jones, Jacob'" => 'R1',
    'PI:dsemi contains Jones' => 'R1 R3', 'AWARD:copies > 1' => 'R1 R3', 'AWARD:copies = 1' => 'R2', '(AWARD:copies > 1 and DEPT = B) or END_DATE:year = 2027' => 'R2 R3', 'AMT >= 1000 and <= 3000' => 'R2 R3',
    'AMT > 1000 and < 5000 and DEPT = B' => 'R3', 'END_DATE:fy >= FY26 and <= FY27' => 'R1 R2 R4', 'DEPT = A or AMT >= 9000 and <= 9999' => 'R1 R2 R4') as $q => $w) {
    $n = (string)count(explode(' ', $w));
    // (a skip condition takes no parentheses inside count(), on any build)
    ck('PC ' . $q, array(send($R, $S, $q), hl($R, $S, $q), cnt($R, $S, $q), $q[0] === '(' ? true : skip_($R, $S, 'count(' . $q . ') = ' . $n)), array($w, $w, $n, true));
}
// ranges of numbers whose width comes from all rows: the label the filter knows
$lab = function ($v) use ($R) { $b = _search_bucket_of('AMT:bin', array('AMT' => 'AMT')); $p = _search_bucket_auto_widths(array(array('type' => 'condition', 'column' => 'AMT:bin', 'op' => '=', 'value' => 'x', 'bucket' => $b)), $R, 'flat'); $l = _search_bucket_labels($p[0]['bucket'], $v); return $l[0]; };
$q = "AMT:bin = '" . $lab('1500') . "'"; $w = send($R, $S, $q);
ck('PC width', array($w !== '' && strpos($w, 'R4') === false, hl($R, $S, $q), cnt($R, $S, $q)), array(true, $w, (string)count(explode(' ', $w))));
$r = run($R, $S); $lk = function ($c) use ($r) { return trim(_snippet_dispatch('lookup', array('ID', $c), $r['data'], array_keys($r['data'][0]), 'standard'), "\x02"); };
ck('PC lookup', array($lk('END_DATE:year = 2027'), $lk("AWARD:copies > 1 and DEPT = B"), $lk('AMT >= 2000 and <= 4000')), array('R2', 'R3', 'R3'));
ck('PC sum', array(trim(_snippet_dispatch('sum', array('AMT', 'END_DATE:fy = FY26'), $r['data'], array_keys($r['data'][0]), 'standard'), "\x02")), array(trim(_snippet_dispatch('sum', array('AMT', 'ID = R1 or ID = R4'), $r['data'], array_keys($r['data'][0]), 'standard'), "\x02")));
ck('PC pivot', array(pv($R, $S, 'END_DATE:fy = FY26'), pv($R, $S, 'AWARD:copies > 1'), pv($R, $S, 'AMT >= 1000 and <= 3000')), array(pv($R, $S, 'ID = R1 or ID = R4'), pv($R, $S, 'ID = R1 or ID = R3'), pv($R, $S, 'ID = R2 or ID = R3')));
$rw = prepare_rewrite_rules(array(array('targetColumn' => 'DEPT', 'condition' => 'AWARD:copies > 1', 'template' => 'dup')), array_keys($R[0]), $R); $o = array();
foreach ($R as $x) if (evaluate_format_condition($x, $rw[0]['_parsed'])) $o[] = $x['ID'];
ck('PC rewrite', implode(' ', $o), 'R1 R3');
// a nested table's column in the same condition: the report's rows are counted, not its sub-rows
$RN = array(array('ID' => 'R1', 'AWARD' => 'A-1', 'SUB' => '@@JSON[{"PROD":"x"},{"PROD":"x"},{"PROD":"y"}]'), array('ID' => 'R2', 'AWARD' => 'A-2', 'SUB' => '@@JSON[{"PROD":"x"}]'), array('ID' => 'R3', 'AWARD' => 'A-2', 'SUB' => '@@JSON[{"PROD":"y"}]'));
ck('PC nested', array(cnt($RN, $S, 'AWARD:copies > 1 and PROD = x'), cnt($RN, $S, 'AWARD:copies = 1 and PROD = x'), cnt($RN, $S, 'AWARD:copies > 1')), array('1', '2', '2'));
// a column whose own name ends like one is that column
$RC = array(array('ID' => 'R1', 'END:fy' => 'FY26'), array('ID' => 'R2', 'END:fy' => 'FY27')); ck('PC own name', array(cnt($RC, $S, '{END:fy} = FY26'), send($RC, $S, '{END:fy} = FY26')), array('1', 'R1'));

// ---- UR ----
$S = st($F); $r = run(array(array('ID' => 'R1', 'AMT' => '1')), $S); _snippet_journal_toggles(false); journalUnreadCols(array('DUE' => true)); $GLOBALS['penumbra_run_journal_warnings'] = array();
$rows = array(array('ID' => 'R1', 'AMT' => '1'), array('ID' => 'R2', 'AMT' => '2')); $g = array();
foreach (array('Due:ym = "May 2026"', 'Due:ym != "May 2026"', 'Due:year = empty', 'Due:copies = 1') as $q) {
    $t = parse_format_condition($q, array('ID', 'AMT')); $n = 0; foreach ($rows as $x) if (evaluate_format_condition($x, $t)) $n++;
    $g[] = array($n, ids(php_apply_search_filter($rows, 'standard', $q)));
}
ck('UR', array($g, array_keys($GLOBALS['penumbra_run_journal_warnings'])), array(array_fill(0, 4, array(0, '')), array('DUE')));
journalUnreadCols(array()); $GLOBALS['penumbra_run_journal_warnings'] = array();

// ---- DS ----
$st = array('query' => 'SELECT 1 FROM DUAL', 'reportTitle' => 'T', 'viewOptions' => array('journalToggles' => array(array('key' => 'done', 'label' => 'Complete')), 'journalFields' => array(array('key' => 'stat', 'type' => 'pick', 'label' => 'Status'), array('key' => 'place', 'type' => 'text', 'label' => 'City, State'), array('key' => 'due', 'type' => 'date', 'label' => 'Due'))));
$g = function ($by) use ($st) { $st['groupBy'] = $by; $d = penumbraApiDescribe('x', $st, array()); return $d['grouping'] === null ? null : $d['grouping']['by']; };
ck('DS', array($g('DEPT,__JOURNAL_FIELD__place'), $g('__JOURNAL_TOGGLE__done'), $g('__JOURNAL_BY__done,__JOURNAL_ON__stat'), $g('__JOURNAL_BY__due'), $g('__JOURNAL_FIELD__due:ym'), $g('__JOURNAL_FIELD__gone'), $g('')),
    array(array('DEPT', 'City, State'), array('Complete'), array('Complete by', 'Status on'), array('Due set by'), array('Due:ym'), array('__JOURNAL_FIELD__gone'), null));

// ...and an older save, a column with a comma in its name by its shown name (or one it had, or a who / when column's)
$st['viewOptions']['journalFields'][2]['oldLabels'] = array('Day, due');
$g2 = function ($by, $cols) use ($st) { $st['groupBy'] = $by; $st['layoutColumnNames'] = $cols; $d = penumbraApiDescribe('x', $st, array()); return $d['grouping']['by']; };
ck('DS comma', array($g('City, State,DEPT'), $g('DEPT,CITY, STATE'), $g('City, State set by,DEPT'), $g2('Day, due,DEPT', array('DEPT')), $g2('City, State,DEPT', array('CITY', 'STATE', 'DEPT')), $g('A,B')),
    array(array('City, State', 'DEPT'), array('DEPT', 'City, State'), array('City, State set by', 'DEPT'), array('Due', 'DEPT'), array('City', 'State', 'DEPT'), array('A', 'B')));

// ---- AP: a name with an apostrophe or parentheses in an e-mail's text and in a skip condition ----
clean();
$F = array(array('key' => 'rev', 'type' => 'text', 'label' => "Dean's pick", 'oldLabels' => array()), array('key' => 'lead', 'type' => 'text', 'label' => 'Lead (2025)', 'oldLabels' => array()));
$R = array(array('ID' => 'R1', 'AMT' => '1', 'DEPT' => 'A', "PI'S NOTE" => 'x', 'COST (K)' => '5', 'FEE(K)' => '1'), array('ID' => 'R2', 'AMT' => '10', 'DEPT' => 'A', "PI'S NOTE" => 'y', 'COST (K)' => '7', 'FEE(K)' => '2'), array('ID' => 'R3', 'AMT' => '100', 'DEPT' => 'B', "PI'S NOTE" => 'x', 'COST (K)' => '9', 'FEE(K)' => '3'));
store(array('rev' => array('R1' => 'yes', 'R2' => 'no'), 'lead' => array('R1' => 'ann', 'R3' => 'ann'))); $S = st($F); $r = run($R, $S);
$say = function ($x) use ($r) { return trim(strip_tags(str_replace("\x02", '', execute_email_snippet($x, $r['data'], array_keys($r['data'][0]), 'standard')))); };
foreach (array("count({Dean's pick} = yes) rows" => '1 rows', "Don't: count(DEPT = A) rows" => "Don't: 2 rows", "The dean's count(DEPT = A) and the PI's count(DEPT = B)" => "The dean's 2 and the PI's 1", "sum(AMT, {Dean's pick} = yes) in all" => '1 in all',
    "count({PI'S NOTE} = x) of count(DEPT = A)" => '2 of 2', "case(count({Dean's pick} = yes) > 0, 'some, or all', none)" => 'some, or all', "count(DEPT = 'A') and count(DEPT = 'B')" => '2 and 1', "case(DEPT='A', 'x (1)', 'y')" => 'x (1)', "count({Lead (2025)} = ann)" => '2',
    "count({Dean's pick} = yes) yes, count({Dean's pick} = no) no" => '1 yes, 1 no', "(count({Dean's pick} = 'yes') of the deans' rows)" => "(1 of the deans' rows)", "count({Dean's pick} = 'yes') for the deans' team :)" => "1 for the deans' team :)", "sum(AMT, {Dean's pick} = yes), sum(AMT, {PI'S NOTE} = 'x')" => '1, 101') as $q => $w) ck('AP text ' . $q, $say($q), $w);
$skips = function ($id, $R, $S, $list) {   // a line: T, F or - (no answer: the mail goes, and the log says so), and the condition
    foreach (explode("\n", $list) as $l) if (strlen($l) > 2) ck($id . ' ' . substr($l, 2), skip_($R, $S, substr($l, 2)), $l[0] === 'T' ? true : ($l[0] === 'F' ? false : null));
};
$skips('AP skip', $R, $S, <<<'LIST'
T count({Dean's pick} = yes) = 1
T count({Lead (2025)} = ann) = 2
T count({PI'S NOTE} = x) = 2
T count({COST (K)} > 6) = 2
T count({FEE(K)} > 1) = 2
T sum(AMT, {Lead (2025)} = ann) = 101
T count((DEPT = A or DEPT = B) and AMT > 5) = 2
T calc((sum(AMT) + 9) / 2) = 60
T count(DEPT = 'A') = 2
T count("DEPT = A") = 2
F count({Dean's pick} = yes) = 2
F count({Lead (2025)} = ann) = 0
F count((DEPT = A or DEPT = B) and AMT > 5) = 0
F count((DEPT = A and (AMT = 1 or AMT = 2))) = 0
- count(DEPT = me(email)) = 0
- count(DEPT = nope(A)) = 0
- sum(NOPE) = 0
LIST
);

// ---- NV: a value by a nested column's plain name in an e-mail's text, a journal column having the name too (the page's list: p_filtersrv.js PD1-body) ----
clean();
$FV = array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Not started'), array('id' => 'o3', 'label' => 'Done'))), array('key' => 'pct', 'type' => 'text', 'label' => 'Pct'));
$RV = array(array('ID' => 'P-1', 'AMT' => '1', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[{"PT_ID":"1","STATUS":"Awarded","PCT":"10"},{"PT_ID":"4","STATUS":"Closed","PCT":"5"},{"PT_ID":"5"}]'), array('ID' => 'P-2', 'AMT' => '10', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'AMT' => '100', 'DEPT' => 'B', 'ACTIVE' => '@@JSON[{"PT_ID":"2","STATUS":"Done","PCT":"30"}]'));
store(array('status' => array('P-1' => 'o3', 'P-2' => 'o3'), 'pct' => array('P-1' => '7', 'P-2' => '900')));
$say = function ($x, $R, $S) { $r = run($R, $S); return trim(strip_tags(str_replace("\x02", '', execute_email_snippet($x, $r['data'], array_keys($r['data'][0]), 'standard')))); };
foreach (array('distinct(STATUS)' => '3', 'mode(STATUS)' => 'Awarded', 'sum(PCT)' => '45', 'avg(PCT)' => '15', 'max(PCT)' => '30', 'min(PCT)' => '5', 'median(PCT)' => '10', 'rank(1, PCT)' => '30', 'percentile(50, PCT)' => '10', 'lookup(STATUS, ID = P-3)' => 'Done',
    'sum(PCT, PCT > 9)' => '40', 'sum(PCT, PT_ID = 1)' => '10', 'sum(PCT, DEPT = B)' => '30', 'sum(PCT, STATUS = Done)' => '15', 'sum(AMT, STATUS = Done)' => '11', 'count(STATUS = Done)' => '2', 'count(PT_ID = 1)' => '1', 'sum(ACTIVE.PCT)' => '45', 'count(ACTIVE.STATUS = Done)' => '1') as $q => $w) ck('NV ' . $q, $say($q, $RV, st($FV)), $w);
$RD = $RV; foreach ($RD as $i => $x) $RD[$i]['PCT'] = (string)pow(2, $i); ck('NV data column', array($say('sum(PCT)', $RD, st($FV)), $say('sum(PCT, STATUS = Done)', $RD, st($FV))), array('7', '3'));

// ---- GO: a send grouped by a renamed column's old name that a nested table's column has ----
clean();
$FD = array(array('key' => 'status', 'type' => 'pick', 'label' => 'Stage', 'oldLabels' => array('Status'), 'options' => array(array('id' => 'o1', 'label' => 'Not started'), array('id' => 'o3', 'label' => 'Done'))), array('key' => 'step', 'type' => 'text', 'label' => 'Step', 'oldLabels' => array('Todo')));
$RD = array(array('ID' => 'P-1', 'AMT' => '1', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[{"PT_ID":"1","STATUS":"Awarded"},{"PT_ID":"4","STATUS":"Closed"}]'), array('ID' => 'P-2', 'AMT' => '10', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[]'), array('ID' => 'P-3', 'AMT' => '100', 'DEPT' => 'B', 'ACTIVE' => '@@JSON[{"PT_ID":"2","STATUS":"Done"}]'));
store(array('status' => array('P-1' => 'o3', 'P-2' => 'o3'), 'step' => array('P-1' => 'call'))); $S = st($FD);
$by = function ($g) use ($RD, $S) { return gids(run($RD, array_merge($S, array('groupBy' => $g)))); };
ck('GO', array($by('STATUS'), $by('Stage'), $by('__JOURNAL_FIELD__status'), $by('Todo'), $by('DEPT,Todo')), array('[Blank]: P-2 | Awarded: P-1 | Closed: P-1 | Done: P-3', 'Done: P-1,P-2 | [Blank]: P-3', 'Done: P-1,P-2 | [Blank]: P-3', 'call: P-1 | [Blank]: P-2,P-3', $by('DEPT,Step')));
$RN = $RD; foreach ($RN as $i => $x) unset($RN[$i]['ACTIVE']); ck('GO no nested table', gids(run($RN, array_merge($S, array('groupBy' => 'STATUS')))), 'Done: P-1,P-2 | [Blank]: P-3');
// ...in a run of several tasks: the names of the report before are not this one's (a Status of its own there; none here, but a column that was renamed)
store(array('status' => array('P-1' => 'o3'), 'step' => array('P-1' => 'call'))); $SA = st(array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => $FD[0]['options'])));
$SB = st(array($FD[1])); $two = array(run($RD, array_merge($SA, array('groupBy' => 'DEPT'))), run($RD, array_merge($SB, array('groupBy' => 'DEPT'))));
ck('GO the task after another report', array(gids(apply_search_filter_via_raw($two[1], 'STATUS = Done')), in_array('STATUS', _search_virtual_column_names($RD), true)), array('B: P-3', true));

// ---- EM ----
$P = array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'None yet', 'old' => array('Empty')), array('id' => 'o2', 'label' => 'In progress', 'old' => array('Started')))));
foreach (array('old', 'oldLabels') as $k) foreach ($P[0]['options'] as $i => $x) $P[0]['options'][$i][$k] = $x['old'];
clean(); store(array('status' => array('R1' => 'o1', 'R2' => 'o2'))); $R = array(array('ID' => 'R1', 'AMT' => '1'), array('ID' => 'R2', 'AMT' => '2'), array('ID' => 'R3', 'AMT' => '4')); $S = st($P);
foreach (array('Status = empty' => 'R3', 'Status != empty' => 'R1 R2', 'Status = //Empty//' => 'R1', 'Status = Started' => 'R2', 'Status = //Started//' => 'R2', 'Status != //Started//' => 'R1 R3', "Status = 'None yet'" => 'R1') as $q => $w) {
    $all3('EM', $R, $S, $q, $w);
    ck('EM rules ' . $q, array(hl($R, $S, $q), cnt($R, $S, $q)), array($w, (string)count(explode(' ', $w))));
}
// ---- SK: a skip condition with parentheses, an apostrophe or a lone "empty" in it, or a call in a call, is read whole, on the rows, or not at all (_custcond_read, 2026-12-24) ----
// not at all: no answer, and the mail goes; but a call in a call is then as the engine reads it
clean(); store(array()); marks(array()); notes(array()); $S = st(array(), array());
$RK = array(array('ID' => 'P-1', 'STATUS' => 'Open', 'TYPE' => 'A', 'AMT' => '1200', 'DUE' => '1/5/2026'), array('ID' => 'P-2', 'STATUS' => 'Closed', 'TYPE' => 'B', 'AMT' => '300', 'DUE' => '12/5/2025'),
    array('ID' => 'P-3', 'STATUS' => 'Open (new)', 'TYPE' => 'A', 'AMT' => '50', 'DUE' => '1/5/2030'), array('ID' => 'P-4', 'STATUS' => 'Pending', 'TYPE' => 'B', 'AMT' => '', 'DUE' => ''));
$skips('SK lists', $RK, $S, <<<'LIST'
T count((AMT > 100)) = 2
T count(STATUS = 'Open (new)') = 1
T count((STATUS = Open) or (TYPE = B)) = 3
T count(TYPE = A and (STATUS = Open or AMT < 100)) = 2
T calc((sum(AMT) + 50) / 2) = 800
F count((AMT > 100)) = 0
F count(STATUS = 'Open (new)') = 0
F count(TYPE = A) = 0
- count(STATUS in (Open, Closed)) = 0
- count(STATUS IN ('Open', 'Closed')) = 0
- count(STATUS IN(Open, Closed)) = 0
- count(not (STATUS = Open)) = 0
- count(NOT(STATUS = Pending)) = 0
- count(DUE < (today + 30)) = 0
- count(AMT > (100 + 50)) = 0
- count(STATUS = Open (new)) = 0
- count(TYPE = A and not (STATUS = Open)) = 0
- count(STATUS is not (Open)) = 0
- count(TYPE, ('14','06')) = 0
- count(TYPE = /^('14','06')/) = 0
- count(STATUS in ("Open", "Closed")) = 0
- count(STATUS in ("Open")) = 0
- count(AMT > (100)) = 0
- sum(AMT, STATUS in (Open, Closed)) = 0
- count(STATUS contains (new)) = 1
LIST
);
// names with parentheses; who and when; a call in parentheses, once (2) = -2, and one in a call, whose $1,250.50 were two arguments and whose (500) was 500
clean(); store(array('due' => array('P-1' => '2027-05-01'), 'step' => array('P-1' => 'call', 'P-2' => 'call'))); marks(array('flag' => array('P-2'))); notes(array());
$SP = st(array(array('key' => 'due', 'type' => 'date', 'label' => 'Due (est)'), array('key' => 'step', 'type' => 'text', 'label' => 'Next step (PI)')), array('journalToggles' => array(array('key' => 'flag', 'label' => 'Flag (A)')), 'journalToggleWho' => true));
$RN = array(array('ID' => 'P-1', 'STATUS' => 'Open', 'AMT' => '-500', 'ACC' => '(1500)', 'COST (K)' => '5', 'ACTIVE' => '@@JSON[{"PT_ID":"1","SUB (K)":"5"}]'),
    array('ID' => 'P-2', 'STATUS' => 'Open', 'AMT' => '1500', 'ACC' => '200', 'COST (K)' => '15', 'ACTIVE' => '@@JSON[{"PT_ID":"2","SUB (K)":"15"}]'), array('ID' => 'P-3', 'STATUS' => 'Closed', 'AMT' => '9000', 'ACC' => '300', 'COST (K)' => '30', 'ACTIVE' => '@@JSON[]'));
$skips('SK names', $RN, $SP, <<<'LIST'
T count(COST (K) empty) = 0
T count(COST (K) > 6) = 2
T sum(COST (K)) = 50
T max(COST (K)) = 30
T count(Next step (PI) = call) = 2
T count({Flag (A)} = 1) = 1
T sum(AMT, COST (K) > 6) = 10500
T (count(STATUS = Open)) = 2
T (count(STATUS = Open) = 2)
T 2 = (count(STATUS = Open))
T (sum(AMT)) > 5
T abs(min(AMT)) > 100
T abs(min(ACC)) = 1500
T round(min(AMT), 0) < 0
T count(AMT > min(AMT)) = 2
T calc(min(AMT) * 2) < 0
T calc(max(AMT) + min(AMT)) = 8500
T calc(0 - min(AMT)) = 500
T calc(min(ACC) + 5) < 0
T calc(abs(min(AMT)) + 5) = 505
T case(min(AMT) < 0, 1, 0) = 1
F count(Flag (A) BY = lee) = 0
F count(Next step (PI) SET BY = jdoe) = 0
F count({COST (K)} > 6) = 0
F (count(STATUS = Open)) < 1
F ((count(STATUS = Open) < 1))
F calc(min(AMT) * 2) > 100
- count(not COST (K) > 6) = 0
T count(COST (K):copies > 1) = 0
- count({COST (K)}:copies > 1) = 0
- count(AMT < COST (K)) = 0
- count(STATUS = Open, COST (K) > 6) = 0
- count(COST (K) 15) = 0
- count(COST (K)) = 0
F count(ACTIVE.SUB (K) > 6) = 0
F count({ACTIVE.SUB (K)} > 6) = 0
F count(Due (est):year = 2027) = 0
F count(SUB (K) > 6) = 0
- count(COST (K) > 6, STATUS = Open) = 1
- count((AMT > ACC)) = 0
- sum(AMT (x)) = 0
- calc((AMT + 5)) = 5
- (sum(AMT) / 2) = 5000
- not (count(STATUS = Open) = 0)
- (count(STATUS = Open) = 0) and (count(STATUS = Late) = 0)
- (sum(AMT) + sum(COST (K))) > 5
T count(ACC = min(ACC)) = 1
T case((count(STATUS = Open) = 2) and (count(STATUS = Closed) = 1), 1, 0) = 1
F case((count(STATUS = Open) = 0) and (count(STATUS = Closed) = 1), 1, 0) = 1
LIST
);
clean(); store(array()); marks(array()); $S = st(array(), array());
$RQ = array(); foreach (array('Open|A|(500)|Phase (2)|09|2', 'Open|A|100|Phase (2)|08|5', 'Closed|B|50|Phase (1)|01|5') as $i => $x) { $x = explode('|', $x); $RQ[] = array('ID' => 'P-' . ($i + 1), 'STATUS' => $x[0], 'DEPT' => $x[1], 'AMT' => $x[2], 'PHASE' => $x[3], 'MON' => $x[4], 'NUM' => $x[5]); }
$skips('SK calls', $RQ, $S, <<<'LIST'
T (count((STATUS = Open) and (DEPT = A)) = 2)
T count((STATUS = 'Open') and (DEPT = A)) = 2
T calc((max(NUM)) + 1) = 6
T calc(((count() - 10)) * 2) = -14
T min(AMT) = (500)
F (count((STATUS = Open) and (DEPT = A)) = 0)
- string(mode(PHASE)) != 'Phase (2)'
- string(mode(PHASE)) = 'Phase (2)'
- (count(STATUS = Open)) != (2)
- (count(STATUS = Open)) = (2)
- (2) = (count(STATUS = Open))
- (sum(NUM)) > ((5))
F calc(case(count() > 2, (count(STATUS = Open)), 0) + 1) != 3
F case((count() > 2), (count(STATUS = Open)), 0) != 2
T case(count() > 2, (min(AMT)), 0) = -500
F case(count() > 2, (min(AMT)), 0) > 0
- case(count() > 2, (-7), 0) = -7
- calc((count() * 10%) + 1) > 1
T case((count() > 2) and (mode(STATUS) != Closed), 1, 0) = 1
- case(not (count() > 3), 1, 0) = 1
F case(min(AMT) = '(500)', 1, 0) = 0
F count(PHASE = mode(PHASE)) = 0
F count(PHASE != mode(PHASE)) = 2
F case((count() > 2) and ('Open' != mode(STATUS)), 1, 0) = 1
- count(('Open' = STATUS) and (DEPT = A)) = 0
F calc((max(MON)) + 1) < 5
- calc((50% - 10)) > 0
- calc((2026-01-05)) > 0
T case(count() > 2, mode(PHASE), 0) = 'Phase (2)'
F case(count() > 2, mode(PHASE), 0) != 'Phase (2)'
F case(count() > 2, lookup(PHASE, ID = P-1), 0) != 'Phase (2)'
- string(min(AMT)) != '(500)'
- case(count() > 2, string(min(AMT)), 0) != '(500)'
- date_diff(mode(PHASE), 2026-01-01) != 5
T mode(PHASE) = Phase (2)
F mode(PHASE) != Phase (2)
LIST
);
$RB = array(); foreach (array('Open|$1,250.50|-500|2030-01-05|(2)|(blank)|2000|5', 'Open|($2,500.00)|2,000|2020-01-05|(2)|(blank)|10|3', 'Closed|$90.00|90|2031-05-01|3|x|2|4') as $i => $x) { $x = explode('|', $x); $RB[] = array('ID' => 'P-' . ($i + 1), 'STATUS' => $x[0], 'BAL' => $x[1], 'AMT' => $x[2], 'DUE' => $x[3], 'P' => $x[4], 'X' => $x[5], 'N' => $x[6], 'K' => $x[7]); }
$skips('SK amounts', $RB, $S, <<<'LIST'
T round(max(BAL), 0) = 1251
T round(max(AMT), 0) = 2000
T abs(min(BAL)) = 2500
T calc(max(BAL) * 2) = 2501
T calc(max(BAL) - min(BAL)) = 3750.5
T calc(max(AMT) - min(AMT)) = 2500
T calc(min(AMT)-min(AMT)) = 0
T calc(5-min(AMT)) = 505
T calc(100 - min(AMT) * 2) = 1100
T calc((sum(N)-max(K)-min(K))/2) = 1002
T count(AMT = min(AMT)) = 1
T max(BAL) = 1,250.50
T max(BAL) = $1,250.50
T min(BAL) = (2,500)
T min(BAL) = -2,500
T max(BAL) >= 1,250
T case(1 = 1, '(2)', 0) = '(2)'
T mode(P) = (2)
T (count(ID != empty)) = (count(STATUS != empty))
T round(calc(max(BAL) / 3), 0) = 417
T calc(5-round(min(AMT), 0)) = 505
T calc(5 - lookup(AMT, ID = P-1)) = 505
T calc(min(AMT) * 2, 2) = -1000
T (min(AMT) < -100)
T (-100 > min(AMT))
T (max(DUE) <= 2031-05-01)
T min(BAL) = (2,500.00)
F round(max(BAL), 0) < 5
F abs(max(BAL)) < 5
F calc(max(BAL) * 2) = 0
F calc(5-min(AMT)) < 5
F calc((sum(N)-max(K)-min(K))/2) = 0
- count(BAL contains max(BAL)) = 0
F case(1 = 1, '(2)', 0) != '(2)'
F mode(X) != '(blank)'
F mode(P) != '(2)'
- count(ID != empty) = (3)
F (count(STATUS = Open)) < (count(STATUS = Closed))
F count(BAL >= max(BAL) / 2) = 0
F count(BAL < max(BAL) - 100) = 0
F round(max(BAL) / 3, 0) = 0
F calc(5-round(min(AMT), 0)) < 1
F (min(AMT) > -100)
F (max(DUE) < 2031-05-01)
F (max(DUE) < today - 30)
T case(1 = 1, min(BAL), 0) = -2500
T case(min(BAL) < 0, 1, 0) = 1
T case((min(BAL) < 0), 1, 0) = 1
T case(max(BAL) > 1000, 1, 0) = 1
T case(max(BAL) = 1250.5, 1, 0) = 1
T calc(case(1 = 1, min(BAL), 0) * 2) = -5000
T abs(case(1 = 1, min(BAL), 0)) = 2500
F case(max(BAL) = '$1,250.50', 1, 0) = 0
T case(max(BAL) = '$1,250.50', 1, 0) = 1
F case(min(BAL) = '($2,500.00)', 1, 0) = 0
T case(1 = 1, mode(P), 0) = '(2)'
F case(1 = 1, mode(P), 0) != '(2)'
T case(1 = 1, mode(P), 0) = -2
- case(1 = 1, (-7), 0) != -7
T case(1 = 0, 5, (count(STATUS = Open))) = 2
- mode(STATUS) = ('Open')
- mode(STATUS) != ('Open')
- ('Open') = mode(STATUS)
- ("Open") != mode(STATUS)
- (mode(STATUS)) != ('Open')
- ((mode(STATUS)) = ('Open'))
- (mode(STATUS)) != (('Open'))
- mode(STATUS) != (Open)
- mode(STATUS) = (Open)
- mode(STATUS) != (Late)
- (mode(STATUS)) = (Open)
- (mode(STATUS)) != (Open)
- (Late) = (mode(STATUS))
- mode(X) = (blank)
- mode(X) != (blank)
- min(AMT) = (-500)
- min(AMT) != (-500)
- (min(AMT)) != (-500)
- min(AMT) > (-600)
- (-600) > min(AMT)
- max(DUE) > (2031-01-01)
- max(DUE) < (2031-01-01)
- (max(DUE)) < (2031-01-01)
- (2031-06-01) > max(DUE)
- (2031-06-01) < max(DUE)
- max(DUE) < (today)
- max(DUE) > (today)
- (max(DUE)) < (today)
- (max(DUE) < (today))
- (today) < (max(DUE))
- max(DUE) < (today + 30)
- (count(ID != empty) = (3))
- (3) = (count(ID != empty))
- (sum(AMT)) > (((5)))
- sum(AMT) > ((5))
F count(BAL <= min(BAL) / 2) = 0
F count(DUE < today + 30 and BAL = min(BAL)) = 0
F count(DUE < today and BAL = min(BAL)) = 0
- count(AMT > K and BAL = min(BAL)) = 0
F count(AMT > {K} and BAL = min(BAL)) = 0
- count(BAL > min(BAL), STATUS = Open) = 0
- count(BAL contains min(BAL)) = 0
T count(K contains 3 and BAL = min(BAL)) = 1
F count(K contains 3 and BAL = min(BAL)) = 0
F lookup(STATUS, BAL = min(BAL)) != Open
- case(min(BAL) + 5 < 0, 1, 0) = 0
- case(max(BAL) - 100 > 1000, 1, 0) = 0
T case(max(BAL) > 1000 and min(BAL) < 100, 1, 0) = 1
F round(min(BAL) * 2, 0) > -100
- case(count() > 2, (1), (0)) < 1
- case(count() > 2, (5%), 0) < 1
- case(count() > 2, (sum(N) - 100), 0) < 100
- case(count() > 2, ('send'), 'hold') != 'send'
- case(count() > 9, 'send', ('hold')) = 'hold'
F case(count() > 2, min(BAL), 0) != '($2,500.00)'
T case(count() > 2, min(BAL), 0) = '($2,500.00)'
- (count(STATUS = Open) > (5))
- (count(STATUS = Open) < (5))
- (sum(N) != (2012))
- (sum(N) - 5 > 1)
- (-sum(N) < 5)
- (mode(STATUS) = (Open))
- ( mode(STATUS) ) = (Open)
- (mode(STATUS)) != ( Open )
- ((mode(STATUS))) = (Open)
- max(DUE) > (1 Jan 2032)
- max(DUE) = (2031-05-01)
- min(AMT) != (- 500)
- min(AMT) != ((-500))
- count((N > 5000)) >= (5)
- calc((sum(N)-100)) > (5000)
- (5) < sum(N, (N > 1))
- (count((N > 5000))) >= (5)
LIST
);
$RF = array(); foreach (array('100.10|-.5|$-1,250.50', '200.20|3|$90.00', '-300.30|4|$5.00') as $i => $x) { $x = explode('|', $x); $RF[] = array('ID' => 'P-' . ($i + 1), 'ADJ' => $x[0], 'H' => $x[1], 'Z' => $x[2]); }   // the sum of ADJ is -5.7E-14
$skips('SK odd', $RF, $S, <<<'LIST'
T calc(1000-sum(ADJ)) > 999
T calc(5-min(H)) = 5.5
F calc(1000-sum(ADJ)) = 0
F calc(5-min(H)) = 0
- case(min(Z) > -5000, 1, 0) = 0
T (sum(ADJ)) = 0
F (sum(ADJ)) < 0
F (sum(ADJ))
LIST
);
$RO = array(array('ID' => 'P-1', 'STATUS' => 'Open', 'PI' => "O'Brien", 'DEPT' => "Dean's Office", 'TYPE' => 'New', 'AMT' => '$1,250.50', 'BAL' => '1,250', 'CODES' => '101,204', 'STEP' => '1) New', 'TAGS' => '1,2,3', 'DUE' => '24-DEC-26'),
    array('ID' => 'P-2', 'STATUS' => 'Closed', 'PI' => "O'Brien", 'DEPT' => 'Law', 'TYPE' => 'N/A', 'AMT' => '(500)', 'BAL' => '90', 'CODES' => '101,204', 'STEP' => '1) New', 'TAGS' => '1,2,3', 'DUE' => '01-JAN-26'),
    array('ID' => 'P-3', 'STATUS' => 'Open', 'PI' => 'Lee', 'DEPT' => "Dean's Office", 'TYPE' => 'New', 'AMT' => '$75', 'BAL' => '', 'CODES' => '330', 'STEP' => '2) Done', 'TAGS' => '', 'DUE' => ''));
$skips('SK texts', $RO, $S, <<<'LIST'
T count(PI = O'Brien) = 2
T count(DEPT = Dean's) = 0
T count(PI = O'Brien) > count(PI = O'Neil)
T count((AMT > 1,000) and STATUS = Open) = 1
T (max(AMT)) > 1,000
T string(split, mode(CODES), ',', 1) = '101'
T string(replace, mode(CODES), ',', ';') = '101;204'
- case(count() > 2, mode(AMT, ID = P-1), not Open, 5, 0) = '$1,250.50'
T count((DUE < 12/31/2026) and STATUS = Open) = 1
T count((DUE < "12/31/2026") and STATUS = Open) = 1
T count((DUE = 12/24/2026) or AMT = 9) = 1
T case(mode(AMT, ID = P-1) = '$1,250.50', 1, 0) = 1
T case(lookup(AMT, ID = 'P-1') = '$1,250.50', 'same', 'changed') = 'same'
T case(mode(BAL, ID = P-1) = 'Open', 1, 0) = 0
T (max(DUE)) < 01/01/2027
F count(DEPT = Dean's Office) = 0
F max(AMT, DEPT = Dean's Office) > 5000
F count(PI = O'Brien) = 0
F count(PI = O'Brien) = count(PI = O'Neil)
F mode(PI) != O'Brien
F count((PI = 'O''Brien') and STATUS = Open) = 0
F count((DEPT = 'Dean''s Office') and STATUS = Open) = 0
F (count(PI = 'O''Brien') = 0)
F count((TYPE!=N/A) and (DUE<12/31/2026)) = 0
F mod(max(BAL), 1,000) = 0
F string(split, mode(CODES), ',', 1) != '101'
F (max(DUE)) > 01/01/2027
- count(DEPT = 'Dean's Office') = 0
- count(PI = 'O'Brien') = 0
T (mode(PI)) = O'Brien
- (string(uppercase, 'O''Brien')) != "O'BRIEN"
T ('O''Brien' != Lee)
F ('1' != 1)
T ('1' = 1)
F ('1' < 1)
- (max(AMT, STATUS = Pending)) > 1000
- (max(AMT, STATUS = Pending) > 1000)
- max(AMT, (STATUS = Pending)) > 1000
- max(AMT, (STATUS = Pending)) != 0
- (max(AMT, STATUS = Pending)) = (max(BAL, STATUS = Pending))
- (max(AMT, STATUS = Pending)) = N/A
- (max(AMT, STATUS = Pending)) = (N/A)
- max(AMT, (STATUS = Pending) and TYPE != N/A) != 5
- (lookup(AMT, ID = P-9)) > 100
- (date_diff(now(), max(DUE, STATUS = Pending), days)) > 30
- case((max(AMT, STATUS = Pending) > 1000), 1, 0) = 0
- (calc(lookup(BAL, ID = P-3) + 5)) = 5
- (round(lookup(BAL, ID = P-3), 0)) = 0
- (calc(case(count() > 9, 5) + 5)) = 5
- max(BAL, AMT < min(AMT)) > 0
T (calc(lookup(BAL, ID = P-1) + 5)) = 1255
F count((TYPE!=N/A) and (STATUS!=N/A)) = 0
T count((TYPE != N/A) and (STATUS != N/A)) = 2
- case((max(AMT,STATUS = Pending)>5) and (max(AMT,STATUS = Pending)<9), 1, 0) = 1
- case(max(AMT) > 1,000, 1, 0) = 0
- case(max(AMT) > 1,000, 'send', 'hold') != 'send'
- case(max(BAL) = 1,250, 1, 0) = 0
T case((max(AMT) > 1,000), 1, 0) = 1
F case((count() > 0), mode(PI), 'none') != "O'Brien"
F case((count() > 0), (mode(PI)), '$1,250.50') != "O'Brien"
T case((count() > 9), 'none', mode(PI)) = "O'Brien"
- count((TYPE != N/A or STATUS = empty) and {AMT}>1/2) = 0
F case(count() > 0, (mode(STEP)), 'none') != '1) New'
T case((count() > 0), mode(STATUS), 'none') = 'Open'
F case((mode(CODES) = '101,204'), 1, 0) = 0
F case((mode(TAGS) = '1,2,3'), 1, 0) = 0
F case((lookup(STEP, ID = P-1) = '1) New'), 1, 0) = 0
- case((count() > 0) and STATUS = /Open/, 1, 0) = 0
T count((STATUS = /Open/) and TYPE = New) = 2
- mode(AMT, ID = P-1) != ((1250.50))
- count() != ((3))
- count(TYPE = (New)) = 0
- count((TYPE = (New)) and STATUS = Open) = 0
- count((AMT = BAL) and STATUS = Open) = 0
- case((max(AMT) > LIMIT), 1, 0) = 0
- count((STATUS = /Open) and TYPE = New) = 0
- (count(STATUS = /Op)) = 3
- count((STATUS !/Open/) and TYPE != empty) = 0
T count((STATUS != /Open/) and TYPE != empty) = 1
- count((DUE < 12-31-2026) and STATUS = Open) = 0
- count((DUE < "December 31, 2026") and STATUS = Open) = 0
- count((DUE < DATE '2026-12-31') and STATUS = Open) = 0
- count((DUE < yesterday) and STATUS = Closed) = 0
- count((DUE = 12-24-2026) or AMT = 9) = 0
- count((AMT > 1k) and STATUS = Open) = 0
- count((STATUS != “Open”) and AMT > 5) > 0
- count((AMT < –100) and STATUS = Closed) = 0
- count((STATUS = Open) and "New") = 0
- count((TYPE = {NOPE}) and STATUS = Open) = 0
T count((TYPE = {TYPE}) and STATUS = Open) = 2
- count((STATUS = "Open) and TYPE = New) = 0
- (case(mode(STATUS) = 'Open', 1, 0)) = 1
- (case(mode(STATUS) != 'Open', 1, 0)) = 1
- (case(mode(DEPT) = "Dean's Office", 1, 0)) = 0
- case(max(BAL) > 1000, 1, 0) = max(NOPE, STATUS = Pending)
- (now()) > 01/01/2099
- (now()) > 12/01/2020
- (mode(STATUS)) > Closed
LIST
);
$who = array('lname' => "O'Brien", 'dept' => "Dean's Office", 'ouc2d' => '14', 'pi_eligible' => 1, 'empl_status' => 'A');
foreach (array('count((PI = {LNAME}) and STATUS = Open) = 0' => false, 'count(PI = {LNAME}) = 0' => false, "count(PI = '{LNAME}') = 2" => true, 'count(DEPT = {DEPT} and AMT > 5) = 2' => true, 'count(CODES = /^{OUC2D}/) = 0' => true, 'count(CODES in {OUCS}) = 0' => null, '({PI_ELIGIBLE} != 1)' => false, '{PI_ELIGIBLE} != (1)' => null, 'count(STATUS = Open) = {PI_ELIGIBLE}' => false) as $q => $w) ck('SK recipient ' . $q, skip_($RO, $S, function_exists('_sr_condition_recipient_vars') ? _sr_condition_recipient_vars($q, $who) : _sr_substitute_recipient_vars_sql($q, $who)), $w);
// ...on rows as query.php hands them over, their signs as the page's codes and a project number as its link
$enc = function ($rows) { foreach ($rows as &$r) foreach ($r as $c => $v) if ($c !== 'ID' && strncmp((string)$v, '@@', 2)) $r[$c] = preg_match('/^(?:P\d\d-\d{6}|\d{4}-\d{4})$/', (string)$v) ? '@@HTML<a href="https://oitras.oit.ncsu.edu/resolver/103?id=' . $v . '" class="resolver-link">' . $v . '</a>' : htmlspecialchars((string)$v, ENT_QUOTES); return $rows; };
$F = array(array('key' => 'rev', 'type' => 'text', 'label' => "Dean's pick", 'oldLabels' => array()), array('key' => 'lead', 'type' => 'lookup', 'label' => 'Lead (2025)', 'oldLabels' => array()), array('key' => 'due', 'type' => 'date', 'label' => 'Due by', 'oldLabels' => array()));
$RE = $enc(array(array('ID' => 'P-1', 'PROJ' => 'P24-000001', 'STATUS' => 'Open', 'PI' => "O'Brien", 'DEPT' => 'R&D', 'NICK' => 'Bo "Al" Cy', 'AMT' => '$1,250.50', 'PCT' => '45%', 'DUE' => '24-DEC-26', 'QTY' => '3', 'GPA' => '0.1', 'CODE' => '007', 'MIX' => '5', 'LAST' => '2026-12-24 15:30:00', 'STATUS DATE' => '1/5/2026', 'VOID' => '', 'BOTH' => '5', 'PMIX' => '45%', 'LONGNO' => '12345678901234567', 'MONTH' => 'Dec 2026', 'KIND' => 'Pre-Award', 'HTML' => '@@HTML<b>Open</b>', 'NEAR' => date('m/d/Y', strtotime('today +10 days'))),
    array('ID' => 'P-2', 'PROJ' => 'P24-000002', 'STATUS' => 'Closed', 'PI' => "O'Brien", 'DEPT' => "Dean's Office", 'NICK' => 'N/A', 'AMT' => '($500.00)', 'PCT' => '5%', 'DUE' => '2020-01-05', 'QTY' => '', 'GPA' => '0.2', 'CODE' => '12', 'MIX' => '$ 1,250.50', 'LAST' => '2026-12-23 09:00:00', 'STATUS DATE' => '', 'VOID' => '', 'BOTH' => '2026-01-05', 'PMIX' => '5', 'LONGNO' => '5', 'MONTH' => 'Jan 2027', 'KIND' => 'In Review', 'HTML' => '', 'NEAR' => date('m/d/Y', strtotime('today -10 days'))),
    array('ID' => 'P-3', 'PROJ' => '2024-0001', 'STATUS' => 'open', 'PI' => "Jos\xc3\xa9 N\xc3\xba\xc3\xb1ez", 'DEPT' => '', 'NICK' => 'empty', 'AMT' => '75', 'PCT' => '', 'DUE' => '', 'QTY' => '10', 'GPA' => '', 'CODE' => '3', 'MIX' => 'TBD', 'LAST' => '', 'STATUS DATE' => '', 'VOID' => '', 'BOTH' => '', 'PMIX' => '', 'LONGNO' => '', 'MONTH' => '', 'KIND' => '', 'HTML' => '', 'NEAR' => '')));
// ...with a \ at a quote mark, as the calls in a report are typed (_custcond_quotes, 2026-12-28, lastquote): no answer before, and the mail went out. What has one is what stands in the rows,
// and what can be read two ways has none still
$RM = $enc(array(array('ID' => '1', 'PI' => "O'Brien", 'ITEM' => '5" pipe', 'DIR' => 'C:\\', "DEAN'S SHARE" => '5', 'N' => '1'), array('ID' => '2', 'PI' => "O'Brien", 'ITEM' => '5" of O\'Brien', 'DIR' => 'D:\\it', "DEAN'S SHARE" => '10', 'N' => '2'),
    array('ID' => '3', 'PI' => 'Smith', 'ITEM' => "Dogs' and cats", 'DIR' => 'C:\\', "DEAN'S SHARE" => '20', 'N' => '4'), array('ID' => '4', 'PI' => 'Lee', 'ITEM' => "Dogs' bowl", 'DIR' => 'x', "DEAN'S SHARE" => '20', 'N' => '8')));
$SM = st(array(), array());
$skips('SK marks', $RM, $SM, <<<'LIST'
T count(PI = 'O\'Brien') = 2
F count(PI = 'O\'Brien') = 0
T count(PI != 'O\'Brien') = 2
T count(PI = "O\'Brien") = 2
T count(PI = O\'Brien) = 2
T count(PI contains 'O\'B') = 2
T count(PI = /^O\'Br/) = 2
T count(PI = 'O\'Hara') = 0
T count(ITEM = "5\" pipe") = 1
T count(ITEM = '5\" pipe') = 1
T count(ITEM = '5" of O\'Brien') = 1
T count(ITEM = "5\" of O'Brien") = 1
T count(ITEM = "5\" of O\'Brien") = 1
F count(ITEM != '5" of O\'Brien') = 4
T count(ITEM contains '" of O\'B') = 1
T count(ITEM = '5" of O''Brien') = 1
T count(ITEM = 'Dogs\' and cats') = 1
T count(ITEM = 'Dogs\' and cats' or N > 5) = 2
T count(ITEM = 'Dogs\' bowl' or ITEM contains 'Dogs\' and') = 2
T count(PI = 'O\'Brien' and 'DEAN\'S SHARE' > 5) = 1
T count("DEAN'S SHARE" > 5 and PI = 'O\'Brien') = 1
T sum(N, PI = 'O\'Brien') = 3
T sum(N, 'PI = O\'Brien') = 3
T sum(N, "PI = 'O\'Brien'") = 3
T sum(N, 'PI = "O\'Brien"') = 3
T sum(N, "PI = \"O'Brien\"") = 3
T sum(N, 'ITEM = "5\" pipe"') = 1
T sum(N, 'PI = O\'Brien or PI = "Lee"') = 11
T count('PI = ''Smith''') = 1
T sum(N, "'DEAN\'S SHARE' > 5") = 14
T sum('DEAN\'S SHARE') = 55
T lookup(N, PI = 'O\'Brien') = 1
T mode(PI) = 'O\'Brien'
T max(N, PI = 'O\'Brien') = 2
T string(uppercase, 'O\'Brien') = 'O\'BRIEN'
T 'O\'Brien' = "O'Brien"
F 'O\'Brien' != "O'Brien"
T case(count(PI = 'O\'Brien') = 2, 'it\'s', no) = "it's"
T case(count(PI = 'O\'Hara') = 2, 'it\'s', no) = no
T count(DIR = 'C:\') = 2
T count(DIR = 'C:\' and PI = 'Smith') = 1
T count(DIR = 'C:\' or PI = 'Lee') = 3
T count(DIR = 'C:\' and ITEM != ', x') = 2
T count(DIR = 'C:\' and PI = 'O\'Brien') = 1
T count(DIR = 'C:\' and DEAN'S SHARE > 1 and PI = 'O\'Brien') = 1
T count(DIR = 'C:\' and {"N"} = 1 and PI = 'O\'Brien') = 1
T count(DIR = 'C:\' and ITEM contains 'pipe' and PI = 'O\'Brien') = 1
T count(DIR = 'C:\' or ITEM contains '(x)' or PI = 'O\'Brien') = 3
T count(DIR = 'C:\' or "ITEM" = '(x)' or PI = 'O\'Brien') = 3
T count(DIR = 'C:\' and 'DEAN\'S SHARE' > 1 and PI = 'O\'Brien') = 1
T count(PI = 'O\'Brien' and DEAN'S SHARE > 5) = 1
T count(PI = 'O\'Brien' or {"N"} > 4) = 3
T count(PI = `O'Brien`) = 2
- count(PI = `O\'Brien`) = 0
- count(PI = 'O'Brien') = 0
- count(PI = 'O\\'Brien') = 0
- count('PI = \'O\'Brien\'') = 0
- count(PI != 'x\' and PI = 'Smith') = 1
- count(PI = 'x\', 'y') = 0
- count(PI = 'O\'Brien and N = 5) = 0
- count(PI = 'O\'Brien' and N = '5) = 0
- count(PI = /^'O\'Br'/) = 0
- count(ITEM = /"5\" pipe"/) = 0
- count(PI in ('O\'Brien', Lee)) = 0
LIST
);
// ...a name whose mark has a sign or a word behind it (- , ( / or): one reading, though the text might end there
$RT = array(); foreach (array("Trustees' - Endowed", "Veterans' (old)", "Dogs', cats", '5" (PVC)', '5"/6"', "Dogs' or not", 'x') as $i => $v) $RT[] = array('ID' => (string)($i + 1), 'T' => $v);
$skips('SK marks, a sign behind', $enc($RT), $SM, <<<'LIST'
T count(T = 'Trustees\' - Endowed') = 1
F count(T = 'Trustees\' - Endowed') = 0
T count(T = 'Veterans\' (old)' or T = x) = 2
T count(T = 'Dogs\', cats') = 1
T count(T = "5\" (PVC)") = 1
T count(T = "5\"/6\"") = 1
T count(T = 'Dogs\' or not') = 1
T count("T = 'Trustees\' - Endowed'") = 1
T count('T = "5\" (PVC)"') = 1
LIST
);
// ...cells that hold the \ themselves: what has an answer as it is typed keeps it
$RB = $enc(array(array('ID' => '1', 'PI' => "O\\'Brien", 'ITEM' => '5\\" pipe', 'DIR' => 'D:\\it\\', "DEAN'S SHARE" => '5', 'N' => '2'), array('ID' => '2', 'PI' => 'Smith', 'ITEM' => '(x)', 'DIR' => 'D:\\it', "DEAN'S SHARE" => '9', 'N' => '7'),
    array('ID' => '3', 'PI' => 'Lee', 'ITEM' => 'y', 'DIR' => 'C:\\', "DEAN'S SHARE" => '0', 'N' => '1'), array('ID' => '4', 'PI' => 'x', 'ITEM' => 'z', 'DIR' => 'data', "DEAN'S SHARE" => '3', 'N' => '4')));
$skips('SK marks in cells', $RB, $SM, <<<'LIST'
T count(PI = //O\'Brien//) = 1
F count(PI = //O\'Brien//) = 0
T count(PI != "O\'Brien") = 3
F count(ITEM contains '5\"') = 0
T lookup(PI, ID = 1) = "O\'Brien"
T count("PI != O\'Brien") = 3
T count(DIR contains 'it\'and {"N"} > 1) = 1
F count(DIR contains 'it\'and DEAN'S SHARE > 1) = 2
T count(DIR = 'C:\' or {"ITEM"} = '(x)') = 2
T count(PI = //O\'Brien// or ITEM = 'O\'Hara') = 1
- count(DIR = 'data\'and N > 1) = 1
LIST
);
// ...for a recipient, whose own values go in as well
foreach (array("count(PI = 'O\\'Brien' and DEAN'S SHARE > 5 and PI = {LNAME}) = 1" => true, "count(PI = 'O\\'Brien' and {\"N\"} > 1 and PI = '{LNAME}') = 1" => true, "count(PI = 'O\\'Brien' and PI = {LNAME} and {\"DEAN'S SHARE\"} < 10) = 1" => true,
    "count(PI = 'O\\'Brien' and PI = '{LNAME}') = 2" => true, "count(ITEM = \"5\\\" pipe\" and PI = \"{LNAME}\") = 1" => true, "count(ITEM = 'Dogs\\'' or PI = '{LNAME}') = 2" => true, "count(PI = 'O\\'Brien' and PI != '{LNAME}') = 0" => true,
    "count(PI = 'O\\'Hara' or PI = '{LNAME}') = 0" => false, "count(PI = `O'Brien` or PI = '{LNAME}') = 2" => true, "count(PI = `O\\'Brien` or PI = '{LNAME}') = 2" => null) as $q => $w) ck('SK marks, a recipient: ' . $q, skip_($RM, $SM, _sr_condition_recipient_vars($q, $who)), $w);
clean(); store(array('rev' => array('P-1' => 'yes', 'P-2' => "it's in"), 'lead' => array('P-1' => "17\x1fAnn Lee", 'P-3' => "O'Hara & Co"), 'due' => array('P-1' => '2027-05-01', 'P-2' => '2020-05-01'))); marks(array('done' => array('P-2'))); notes(array('P-1' => 'budget (late)', 'P-2' => "O'Hara's"));
$SJ = st($F, array('journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'journalToggleWho' => true, 'journalRowNotes' => true, 'journalNotesExport' => true));
$skips('SK encoded', $RE, $SJ, <<<'LIST'
T count(PI = O'Brien) = 2
T count(PI = "O'Brien") = 2
F count(PI != O'Brien) = 0
T count((DEPT = R&D or DEPT = Law) and STATUS = Open) = 1
T count((DEPT = 'R&D') and AMT > 1,000) = 1
T count((DEPT = "Dean's Office") and AMT < 0) = 1
T count((DEPT contains 'dean') or PI contains O'B) = 2
T count((NICK = 'Bo "Al" Cy') and QTY = 3) = 1
T count((PROJ = P24-000001) or PROJ = 2024-0001) = 2
T count((PROJ != 'P24-000001') and STATUS = Open) = 1
T count((PI = Jose Nunez) and STATUS = OPEN) = 1
T count((STATUS DATE = 1/5/2026) and STATUS = Open) = 1
T count(({STATUS} = "Open") and "QTY" > 5) = 1
T count((STATUS != //Closed//) and QTY > 5) = 1
T count((LAST = 12/24/2026) or QTY = 10) = 2
T count((AMT > $1,000 and QTY = 3) or (AMT < 0 and STATUS = Closed)) = 2
T count(DUE empty) = 1
T count(QTY is not empty) = 2
T count(QTY not empty) = 2
F count(DUE is empty) = 0
F count((STATUS = `Open`) or QTY > 1) = 0
T (sum(AMT)) = 825.50
T (sum(AMT, STATUS = Open) > 1,000)
F (sum(AMT, STATUS = Closed) > 1,000)
T (sum(GPA)) = 0.3
T (sum(AMT, STATUS = Late)) = 0
T (avg(QTY) = 6.5)
T (min(AMT) = -500)
T (max(PCT)) = 45%
T (count(PCT > 10%)) = 1
T (min(DUE)) < 01/01/2021
T (max(DUE) > 24-DEC-25)
T (max(LAST)) = 12/24/2026
T (max(DUE)) >= (min(DUE))
T (distinct(PI) = 2)
T (distinct(DEPT)) = 2
T abs(min(AMT)) = 500
T (floor(avg(QTY)) = 6)
T (ceil(avg(QTY))) = 7
T (round(avg(QTY), 0)) = 7
T (round(max(AMT), 1)) = 1,250.5
T (fixed(max(AMT))) = 1250.50
T calc(sum(QTY) / count()) > 4
T calc((max(AMT) - min(AMT)) * 2 + 1) = 3502
T calc(-min(AMT) + 10 - 5 - 5) = 500
T calc(sum(GPA) * 10) = 3
T (floor(calc(sum(GPA) * 10))) = 3
T (sum(VOID)) = 0
T count((VOID > 5) or QTY = 3) = 1
T count((QTY != 3) and STATUS != Open) = 1
T count((QTY = '3') and STATUS = Open) = 1
T count((DEPT = //Deans Office//) or QTY = 3) = 1
T (max(NEAR)) = today+10
T (max(NEAR) = sysdate + 10)
T (max(NEAR)) > now()
T count((NEAR < today+30) and NEAR > today-5) = 1
T calc(count() + 2 * 3) = 9
T calc(100 / sum(QTY, STATUS = Open) - 7) > 0.69
T (calc(0.1 + 0.2)) = 0.3
T (calc(3 - 3.3)) = -0.3
T (calc(3 / (3.3 - 3))) = 10
T (calc(9 * (3.3 - 3))) = 2.7
F (calc(0.1 + 0.2)) > 0.3
F (calc((0.1 + 0.2) * 10)) > 3
F (calc((0.1 + 0.2) / 0.1)) > 3
T (ceil(calc((0.1 + 0.2) * 10))) = 3
T (floor(calc((0.7 + 0.1) * 10))) = 8
T (round(max(PCT), 0)) = 45%
T (abs(min(PCT))) = 5%
T string(uppercase, now empty) = "NOW EMPTY"
T (count())
F (count(STATUS = Late))
F (calc(count() - 3))
T count(PI = 'O''Brien') = 2
F count(PI = 'O''Brien') = 0
T count(PI = 'O''Brien' and STATUS = Open) = 1
T count(STATUS = Open and DEPT != 'Dean''s Office') = 2
F count(DEPT = 'R&D') = 0
- count(PROJ = /^'P24'/) = 0
- count(STATUS = //'Open'//) = 0
- count(PI = "O""Brien") = 0
T count(({Dean's pick} = yes) and STATUS = Open) = 1
T count({Dean's pick} = "it's in") = 1
T count({Dean's pick} = empty) = 1
T count({Lead (2025)} = Ann Lee) = 1
T count(({Lead (2025)} contains hara) or Done = yes) = 2
T count(({Lead (2025)} = "O'Hara & Co") and Done = no) = 1
T count((Due by < today) and Done = done) = 1
T count((Done != yes) and STATUS = Open) = 2
T count((Done = empty) and QTY > 5) = 1
T count((Notes > 0) and STATUS = Closed) = 1
T count((Notes = empty) and STATUS = Open) = 1
T count((Notes = budget) or QTY = 10) = 2
T count((Notes contains "O'Hara") and Done = yes) = 1
T count((Notes = '(late)') or QTY = 10) = 2
T (max(PCT)) = 45
- (max(PCT)) > 0.4
T (count(PCT > 10)) = 1
T (sum(PCT)) = 50%
- (max(AMT)) = 12/24/2026
- (max(MIX)) > 5
- (count(MIX > 100)) = 0
T (max(CODE)) = 12
- (max(BOTH)) > 1
- (max(BOTH)) > 12/01/2020
- (max(PMIX)) > 1
- (max(PMIX)) > 1%
- (max(LONGNO)) > 5
- (max(MONTH)) > 12/01/2026
- (max(PI)) > 5
- (max(VOID)) = 0
- (sum(DUE)) = 0
- (avg(DUE)) > 0
- (max(DUE))
- (round(max(DUE), 0)) > 5
- (abs(max(DUE))) > 5
T (abs(min(PCT))) = 5
- (max(AMT)) = 1,25
- (calc(count() + 12/24/2026)) > 1
- (calc(1 / (0.1 + 0.2 - 0.3))) > 4
T calc(max(AMT) - 1,250) = 0.5
T calc(max(AMT) - $1,000) = 250.5
- (count() = 3) = (count() = 4)
- sum (QTY) != count()
- count((PI > 5) or QTY = 3) = 1
- count((STATUS < Alpha) or QTY = 99) = 0
- count((QTY > 12/24/2026) or QTY = 99) = 0
F count((KIND = 'Pre–Award') or QTY = 99) = 0
T mode(KIND) = 'Pre–Award'
- count(KIND = 'Post–Award') = 0
- count(KIND = 'Post Award') = 0
- count(KIND = //Pre​-Award//) = 0
- count(KIND contains '​Pre') = 0
F count((KIND = “Pre-Award”) or QTY = 99) = 0
F count((KIND = 'In Review') or QTY = 99) = 0
- count((KIND = null) or QTY = 99) = 0
- count((KIND = 'null') or QTY = 99) = 0
- count((KIND = blank) or QTY = 99) = 0
F count((HTML = Open) or QTY = 99) = 0
- count(STATUS = 'Open'*) = 0
- count(STATUS = *'Open') = 0
- count((PI = 5) and STATUS = Open) = 0
- count((QTY = Open) and STATUS = Open) = 0
- count((STATUS = "empty") and QTY > 1) = 0
- count((STATUS = "max(AMT)") and QTY > 1) = 0
F count((STATUS = 'Open,') and QTY > 1) = 0
F count((CODE = 7) or STATUS = Late) = 0
- (sum(PI)) = 0
- (avg(QTY, STATUS = Late)) = 0
- (min(AMT, STATUS = Late)) = 0
- (calc(sum(QTY) / count(STATUS = Late))) > 4
- calc(1 / (sum(GPA) * 10 - 3)) > 4
- (calc(max(PCT) * 2)) > 1
- (calc(max(DUE) + 1)) > 1
- count((NICK = empty) and STATUS = Open) = 0
- count(NICK empty) = 0
- count((STATUS = Open and DEPT = Law or DEPT = R&D) and QTY > 1) = 0
- count((DEPT = R&amp;D) and STATUS = Open) = 0
F count((DEPT = Deans Office) and STATUS = Closed) = 0
T count((STATUS = 'Open ') and QTY > 1) = 2
T count((STATUS = 'Dec 2026') and QTY > 1) = 0
- count((STATUS = Open,Closed) and QTY > 1) = 0
- count((STATUS = Op*) and QTY > 1) = 0
- count((STATUS = null) and QTY > 1) = 0
- count((STATUS = PI) and QTY > 1) = 0
- count((STATUS = not Open) and QTY > 1) = 0
- count((STATUS = prompt1) and QTY > 1) = 0
- count((STATUS = 'Closed, Open') and QTY > 1) = 0
F count((STATUS = "Open'") and QTY > 1) = 0
- count((STATUS < Open) and QTY > 1) = 0
- count((STATUS = Open) and QTY > 1 STATUS = Closed) = 0
- count((Done = maybe) or STATUS = Late) = 0
- count((Done > 0) or STATUS = Late) = 0
- count((Notes = 'O Hara') or QTY = 99) = 0
T count((Notes = 'O Mara') or QTY = 99) = 0
- count((Lead = Ann) or QTY = 99) = 0
- (count(STATUS = Open) and count(STATUS = Closed))
- (count(STATUS = Open) = 2) and (count(STATUS = Closed) = 1)
- (count(STATUS = Open) = 2) = 1
- (500)
- (today)
- count (STATUS = Open) = 0
- (count(STATUS = Open) = 2
- (max(DUE)) = 12-24-2026
- (max(DUE)) = 02/31/2026
T (count()) = 03
- (count()) = 3k
- (count() = 3 rows)
- count((STATUS = Open\) or QTY > 1) = 0
LIST
);
// ...what a pattern does not fit, and may be meant by all the same: a day and an amount in another writing, an accent, a dash from Word, a sign that a pattern reads its own way
$skips('SK patterns', $RE, $SJ, <<<'LIST'
- count(DUE = /2026/) = 0
- count(DUE = /2026/) = 1
- count(DUE != /2026/) = 3
- count(DUE = /12-24-2026/) = 0
T count(DUE = /2020/) = 1
T count(DUE = /DEC/) = 1
T count(DUE = /2027/) = 0
T count(DUE = /TBD|Later/) = 0
- count(DUE = /TBD|None/) = 0
T count(NEAR = /[a-z]/) = 0
- count(LAST = /3:30 PM/) = 0
T count(LAST = /15:30/) = 1
- count(MONTH = /December/) = 0
- count(MONTH = /12.2026/) = 0
T count(MONTH = /Feb/) = 0
- count(AMT = /1250/) = 0
- count(AMT = /-500/) = 0
- count(AMT = /$1,250.50/) = 0
T count(AMT = /\$1,250/) = 1
T count(AMT = /^\$/) = 1
T count(AMT = /^$/) = 0
T count(AMT = /9/) = 0
- count(PCT = /0.45/) = 0
T count(PCT = /^45%$/) = 1
- count(PI = /Jose/) = 0
- count(PI = /JOSÉ/) = 0
T count(PI = /José/) = 1
- count(PI = /O’Brien/) = 0
T count(PI = /O'Brien/) = 2
T count(PI = /Smith/) = 0
- count(DEPT = /R&amp;D/) = 0
T count(DEPT = /R&D/) = 1
- count(KIND = /Pre–Aw/) = 0
- count((KIND = /Pre–Aw/) or QTY = 99) = 0
- count(KIND != /Pre–Aw/) = 3
T count(KIND = /Pre-Aw/) = 1
- count(KIND = /Pre​-Aw/) = 0
- count(KIND = /In Rev/) = 0
- count(KIND = /In-Review/) = 0
- count(KIND = /In-Rev/) = 0
- count(KIND = /InReview/) = 0
T count(KIND = /nre/) = 0
T count(KIND = /^[^ ]+$/) = 1
- count(STATUS = /Open | Closed/) = 0
- count(STATUS = /Op.n | Cl.sed/) = 0
- count(STATUS = /( Open)/) = 0
T count(STATUS = /Open|Closed/) = 3
- count(STATUS = /"Open"/) = 0
T count(STATUS = /Pending/) = 0
T count(STATUS = /\d/) = 0
T count(QTY = /^\D+$/) = 0
T count(STATUS DATE = /15/) = 0
T count(STATUS = /^OPEN$/I) = 0
T count(STATUS = /^open$/I) = 1
T count(PROJ = /^P25/) = 0
- count(PROJ = /^P-24/) = 0
- count(PROJ = /^P24-1$/) = 0
T count(PROJ = /^P24-3$/) = 0
- count(PROJ = P24-1) = 0
T count(PROJ = P24-3) = 0
T count(ID = R-1) = 0
T count(PROJ = //P24-1//) = 0
- count(PROJ contains P-24) = 0
T count(PROJ contains P25) = 0
- count(MONTH contains December) = 0
T count(MONTH contains February) = 0
T count(MONTH contains Dec) = 1
- count(KIND contains 'pre award') = 0
- count(KIND contains Preaward) = 0
T count(KIND contains nre) = 0
- count(KIND contains 'Award Pre') = 0
- count(KIND = 'Award Pre') = 0
- count(KIND = 'Review In') = 0
T count(KIND = 'In') = 0
T count(KIND = 'Post Award') = 0
T count(KIND contains 'Award Post') = 0
- count(KIND = /Pre Award|Post Award/) = 0
- count(KIND = /^(Post|Pre Award)$/) = 0
- count(KIND = /^(?:Post|Pre Award)/) = 0
- count(KIND = /Late (old)|Pre Award/) = 0
T count(KIND = /Post Award|Closeout/) = 0
T count(KIND = /(Post|Late) (Award|Review)/) = 0
T count(KIND = /(Late|In) (Award|Late)/) = 0
T count(KIND contains Review) = 1
T count(KIND contains 7) = 0
T count(PROJ contains 25) = 0
T count(PROJ contains '2024-') = 1
T count(CODE contains 14) = 0
T count(CODE contains 12) = 1
T count(DUE contains 2031) = 0
T count(DUE contains TBD) = 0
- count(DUE contains 2026) = 0
- count(DUE contains '12/24/2026') = 0
T count(AMT contains 999) = 0
- count(AMT contains 1250) = 0
- count(AMT contains -500) = 0
T count(PCT contains 99) = 0
- count(PCT contains 0.45) = 0
- count(GPA contains '0.10') = 0
- count(GPA = /0\.10/) = 0
T count(GPA contains '0.1') = 1
- count(GPA = /\.10$/) = 0
- count(QTY contains 3.00) = 0
- count(QTY = /3\.00/) = 0
- count(QTY = /\$3\.00/) = 0
- count(QTY = /$3.00/) = 0
T count(QTY = /$4.00/) = 0
T count(QTY contains 4.00) = 0
T count(QTY = /\$4\.00/) = 0
- count(QTY contains .00) = 0
- count(QTY = /\.00$/) = 0
T count(QTY = /0/) = 1
LIST
);
// ...but a longer code is another one, and a code keeps its zeros: a recipient's unit has no rows, or it has
$skips('SK codes', array(array('ID' => '1', 'ORG' => '2014', 'FY' => 'FY26', 'NOTE' => 'Open (new)', 'LEAD' => 'Doe, Jane A.', 'TEL' => '919-515-2011'), array('ID' => '2', 'ORG' => '060101', 'FY' => 'FY2025 Q1', 'NOTE' => 'Bar Table, top shelf of the north room', 'LEAD' => 'Kim, Lee', 'TEL' => '5/12/2026'), array('ID' => '3', 'ORG' => '0601', 'FY' => '', 'NOTE' => 'costs $5', 'LEAD' => 'Mary Ann Poe', 'TEL' => '')), $S, <<<'LIST'
T count(ORG = /^14/) = 0
T count(ORG = /^60/) = 0
T count(ORG = /^0601/) = 2
T count(ORG = /^1402/) = 0
T count(ORG = /^(14)/) = 0
T count(ORG = /^14-/) = 0
T count(ORG = /01-01/) = 0
- count(ORG = /^(?:601|77)$/) = 0
T count(ORG = /^(?:14|60)/) = 0
T count(ORG = /^(14|60)-(01|02)$/) = 0
T count(ORG = /00$/) = 0
T count(ORG contains 1402) = 0
T count(ORG contains 0601) = 2
T count(ORG contains '1402') = 0
- count(ORG contains '06-01') = 0
- count(ORG = /^601$/) = 0
- count(FY = /FY2026/) = 0
- count(FY = /FY 26/) = 0
- count(FY = /FY25/) = 0
T count(FY = /FY27/) = 0
- count(ID = /R-01/) = 0
- count(NOTE = /Open (new)/) = 0
T count(NOTE = /Open \(new\)/) = 1
- count(NOTE = /Open(new)/) = 0
- count(NOTE = /Open\(new\)/) = 0
- count(NOTE contains 'Open-(new)') = 0
- count(NOTE contains '(open)') = 0
- count(NOTE = /Open \[new\]/) = 0
T count(NOTE = /Open \[old\]/) = 0
T count(NOTE contains '(new)') = 1
T count(NOTE contains '(pen)') = 0
T count(NOTE contains '(ope)') = 0
- count(NOTE = /$5/) = 0
T count(NOTE = /art/) = 0
- count(NOTE contains bartable) = 0
- count(NOTE = /TopShelf/) = 0
T count(NOTE contains bartab) = 0
- count(NOTE contains 'shelf top') = 0
T count(NOTE contains 'Table room') = 0
T count(NOTE = /Bar\|Poe/) = 0
- count(LEAD contains 'Jane Doe') = 0
- count(LEAD = 'Jane Doe') = 0
- count(LEAD = Jane Doe) = 0
- count(LEAD != 'Jane Doe') = 3
- count(LEAD = /Jane Doe/) = 0
- count(LEAD = /^Jane Doe$/) = 0
- count(LEAD = /Jane Doe|Ann Lee/) = 0
- count(LEAD = 'Lee B. Kim') = 0
- count(LEAD contains 'Mary Poe') = 0
T count(LEAD = 'Mary Poe') = 0
T count(LEAD = 'Jane Roe') = 0
T count(LEAD contains 'Jane Kim') = 0
T count(LEAD = 'Doe, Jane A.') = 1
- count(TEL contains 9195152011) = 0
- count(TEL = /9195152011|555/) = 0
T count(TEL contains 9195152012) = 0
T count(TEL contains 512) = 0
- count(TEL contains 5122026) = 0
- count(TEL contains 5152011) = 0
T count(TEL = /^5152011$/) = 0
- count(TEL = /Blank/) = 0
- count(TEL = /\[Blank\]/) = 0
- count(TEL != /blank/) = 3
T count(ORG = /Blank/) = 0
LIST
);
// ...what a last reader found: a value written two ways, a word that ends in "or", a half, two values in one text, a time of day, Word's quotes
$RR = $enc(array(array('ID' => 'P-1', 'STATUS' => 'Closed', 'DUE' => '12/24/2026', 'AMT' => '500', 'RANK' => 'Director', 'CITY' => 'Portland', 'PI' => "O'Connor", 'NAME' => 'Bo Cy', 'BUDGET' => '', 'SPENT' => '', 'DEPT' => '110', 'STEP' => 'Closed (auto)', 'TITLE' => 'party', 'AT' => date('Y-m-d', strtotime('today -3 days')) . ' 09:00:00', 'AT2' => '', 'WORD' => "O\xe2\x80\x99Brien", 'QTY' => '3', 'KEPT' => 'x'),
    array('ID' => 'P-2', 'STATUS' => 'Open', 'DUE' => '12/24/2026 10:15 AM', 'AMT' => '$ 500.00', 'RANK' => 'Professor', 'CITY' => 'Cary', 'PI' => "O'Brien", 'NAME' => 'John  Smith', 'BUDGET' => '$1,100,000.38', 'SPENT' => '1,040,000.88', 'DEPT' => '120', 'STEP' => 'N/A', 'TITLE' => 'modern art', 'AT' => date('Y-m-d') . ' 00:00:30', 'AT2' => date('Y-m-d') . ' 23:59:30', 'WORD' => "O'Brien", 'QTY' => '7', 'KEPT' => ''),
    array('ID' => 'P-3', 'STATUS' => 'Late', 'DUE' => '', 'AMT' => '', 'RANK' => 'Vendor', 'CITY' => 'Durham', 'PI' => 'Lee', 'NAME' => "Ann\xc2\xa0Lee", 'BUDGET' => '', 'SPENT' => '', 'DEPT' => '110', 'STEP' => 'x', 'TITLE' => 'smart', 'AT' => '', 'AT2' => '', 'WORD' => 'Lee', 'QTY' => '9', 'KEPT' => 'y')));
$skips('SK last reader', $RR, $S, <<<'LIST'
- count((DUE = 12/24/2026) and STATUS = Open) = 0
- count((DUE != 12/24/2026) and STATUS = Open) = 1
- count((AMT = 500) and STATUS = Open) = 0
- count((AMT = '500') and STATUS = Open) = 0
- count((AMT != 500) and STATUS = Open) = 1
T count((DEPT = 110) and STATUS = Closed) = 1
T count((RANK = Professor) and STATUS = Open) = 1
F count((RANK != Vendor) and STATUS = Open) = 0
T count((CITY = Portland) and STATUS = Closed) = 1
- count((CITY = Portland STATUS = Open)) = 0
- count((CITY = Portland STATUS = Closed)) = 0
T count(PI = O'Connor or PI = O'Brien) = 2
- count((NAME = //John Smith//) and STATUS = Open) = 0
T count((NAME = John Smith) and STATUS = Open) = 1
- count((NAME contains John Smith) and STATUS = Open) = 0
- count((NAME = //Ann Lee//) and STATUS = Late) = 0
T round(calc(sum(BUDGET) - sum(SPENT)), 0) = 60000
F round(calc(sum(BUDGET) - sum(SPENT)), 0) < 60,000
T fixed(calc(sum(BUDGET) - sum(SPENT)), 0) = 60000
T round(calc(sum(SPENT) - sum(BUDGET)), 0) = -60000
T round(calc(sum(BUDGET) - sum(SPENT)), 1) = 59999.5
T fixed(calc(sum(QTY) / 3)) = 6.33
T round(calc(sum(QTY) / 2)) = 10
- count((DEPT = 110,120) and STATUS != Closed) = 0
- count((DEPT != 110,120) and STATUS != Closed) = 2
T count((BUDGET = 1,100,000.38) and STATUS = Open) = 1
T count((SPENT > 110,120) and STATUS = Open) = 1
- count((STATUS = 'Open or Closed') and DEPT > 1) = 0
- count((STATUS = 'Open/Closed') and DEPT > 1) = 0
- count((STATUS = 'Late and Open') and DEPT > 1) = 0
- count((STATUS = 'Open, Closed') and DEPT > 1) = 0
- count((TITLE contains 'art & music') and DEPT > 1) = 0
T count((STATUS = 'Held/Lost') and DEPT > 1) = 0
T count((STEP = //N/A//) and STATUS = Open) = 1
T count((STEP = //Closed (auto)//) and STATUS = Closed) = 1
F count((STEP = //N/A// or STEP = //x//) and DEPT > 1) = 0
- count((TITLE contains ' art') and DEPT > 1) = 1
- count((TITLE contains 'art ') and DEPT > 1) = 0
- count((TITLE contains ' ') and DEPT > 1) = 3
- count((KEPT = ' ') and DEPT > 1) = 1
T count((TITLE contains 'art') and DEPT > 1) = 3
- count((AT < now()) and STATUS = Open) = 0
- count((AT < sysdate) and STATUS = Open) = 0
T count((AT = today) and STATUS = Open) = 1
T count((AT < today) and STATUS = Closed) = 1
T count((AT < now()-1) or QTY = 99) = 1
- (max(AT)) >= now()
- (max(AT)) = (max(AT2))
T (min(AT)) < now()
T (max(AT)) = today
T (min(AT)) < (max(AT2))
- count((WORD != O'Brien) and DEPT > 1) = 2
F count((NAME != 'John  Smith') and DEPT > 1) = 3
F count((WORD != O'Connor) and DEPT > 1) = 0
T count((DEPT > 110,120) or QTY = 3) = 1
- count((WORD contains O'Br) and DEPT > 1) = 1
T count((WORD = O'Brien) and DEPT > 1) = 2
F count(QTY > 5 and KEPT not empty) = 0
T count(QTY > 5 and KEPT empty) = 1
T count(KEPT is empty and QTY > 5) = 1
F count(KEPT not empty or QTY > 5) = 0
LIST
);
// ...row notes the run does not have; a report's own column called NOTES
$skips('SK hidden notes', $RE, st($F, array('journalRowNotes' => true)), <<<'LIST'
F count((Notes > 0) or QTY = 99) = 0
T count((Notes > 0) or QTY = 99) = 2
LIST
);
$skips('SK no notes', $RE, st($F), <<<'LIST'
- count((Notes > 0) or QTY = 99) = 0
T count(({Dean's pick} = yes) or QTY = 99) = 1
LIST
);
$RO2 = $RE; foreach ($RO2 as $i => $r) $RO2[$i]['NOTES'] = $i ? 'own text' : '';
$skips('SK own notes', $RO2, $SJ, <<<'LIST'
T count((NOTES = own text) and STATUS = Open) = 1
T count((NOTES contains budget) or QTY = 99) = 0
LIST
);
// ...a nested table's column has several values in a row; a column no row has; no rows at all
$RT = array(array('ID' => 'P-1', 'STATUS' => 'Open', 'STAGE' => 'x', 'ACTIVE' => '@@JSON[{"PT_ID":"1","ST":"Open","STAGE":"Old"},{"PT_ID":"2","ST":"Late","STAGE":"x"}]'), array('ID' => 'P-2', 'STATUS' => 'Late', 'STAGE' => 'Old', 'ACTIVE' => '@@JSON[]'));
$skips('SK nested', $RT, $S, <<<'LIST'
F count((ST = Late) and STATUS = Open) = 0
- count((ACTIVE = Late) and STATUS = Open) = 0
- count((ACTIVE contains x) and STATUS = Open) = 0
- count((NOPE = x) and STATUS = Open) = 0
T count((STAGE = Old) or STATUS = Closed) = 1
T count((STATUS = Late) or STATUS = Open) = 2
LIST
);
foreach (array('count((PI = "O\'Brien" or B = 2) and AMT > 5) = 0' => true, '(sum(AMT, (A = 1 or B = 2) and C = 3)) = 0' => true, '(distinct(PI)) > 0' => false, "count(DEPT = Dean's Office) = 0" => true, '(count() = 0)' => true, '(count())' => false, 'calc(count() + 1) = 1' => true, '(max(AMT)) < 5' => null, '(avg(AMT) = 0)' => null,
    'count(STATUS in (Open, Closed)) = 0' => true, 'count(STATUS = Open) = 0' => true, 'case(not (count() > 3), 1, 0) = 0' => null,
    // (2026-12-28, lastquote) a text with a quote mark or a bracket in it, in single quotes: read, too
    "count(PI = 'O\\'Brien') = 0" => true, 'count(ITEM = "5\\" pipe") = 0' => true, "count(ITEM = '5\" of O\\'Brien') = 0" => true, "count(ITEM = '5\" pipe') = 0" => true, "count(ITEM = 'a) b') > 0" => false,
    "count(\"STATUS = 'New :)' or PI = \\\"Smith\\\"\") = 0" => true, "calc(count(FY contains '24) + 5 + count(ITEM contains Dogs')) = 0" => false, "calc(count(FY contains '24) + 5 + count(ITEM contains Dogs') + count(T = '5\"')) = 0" => false,
    "calc(count(ITEM = '5\" pipe') + count(ITEM = /^6\"/)) = 0" => true, "count(PI = 'a) = 0" => true, "count(PI = 'O\\'Brien) = 0" => true, "count(PI = 'a) b' and N = 5) = 0" => true, "count(PI = 'a) b's) = 0" => null, "count(PI = 'a) > 0 and count(PI = b') = 0" => null) as $q => $w) ck('SK no rows: ' . $q, evaluate_custom_condition($q, array(), array(), 'standard', array()), $w);

// ---- SC: every skip condition is read so, not only one with parentheses or an apostrophe (_custcond_read; 2026-12-25, setaside). Before, a call's answer was put back into the text and read
// again: what is F here, or has no answer, was true whatever the rows held, and the mail stayed behind ----
clean(); store(array()); marks(array()); notes(array()); $S = st(array(), array()); $in = function ($n, $f = 'm/d/Y') { return date($f, strtotime(date('Y-m-d') . ' ' . $n . ' days')); };
$RS = $enc(array(array('ID' => 'P-1', 'STATUS' => 'Open', 'PI' => "O'Brien", 'TYPE' => 'New', 'AMT' => '1500', 'BAL' => '$1,250.50', 'DUE' => $in(10), 'LAST' => $in(0, 'Y-m-d') . ' 00:00:01', 'QTY' => '7', 'A' => '1', 'MON' => '09', 'CODES' => '1402', 'PCT' => '45%', 'SMALL' => '0.4%', 'BACK' => $in(-20), 'LEAD' => "O'Brien", 'DONE' => 'Active', 'ODD' => '$ 500.00', 'ACTIVE' => '@@JSON[{"PT_ID":"1","QTY2":"9"}]'),
    array('ID' => 'P-2', 'STATUS' => 'Closed', 'PI' => "O'Brien", 'TYPE' => 'N/A', 'AMT' => '300', 'BAL' => '$90.00', 'DUE' => $in(200), 'LAST' => $in(-3, 'Y-m-d') . ' 09:00:00', 'QTY' => '2', 'A' => '14', 'MON' => '08', 'CODES' => '0601', 'PCT' => '5%', 'SMALL' => '0.2%', 'BACK' => $in(-5), 'LEAD' => 'Lee', 'DONE' => 'Hold', 'ODD' => '20', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'STATUS' => 'Open', 'PI' => 'Lee', 'TYPE' => 'New', 'AMT' => '50', 'BAL' => '($500.00)', 'DUE' => '', 'LAST' => '', 'QTY' => '', 'A' => '20', 'MON' => '01', 'CODES' => '1402', 'PCT' => '', 'SMALL' => '', 'BACK' => '', 'LEAD' => 'Lee', 'DONE' => '', 'ODD' => '', 'ACTIVE' => '@@JSON[{"PT_ID":"2","QTY2":"1"}]')));
// a row condition that found nothing, and "= 0" was so
$skips('SC rows', $RS, $S, <<<'LIST'
- count(AMT between 100 and 2000) = 0
- count(not Open) = 0
- count(STATUS != Open and not New) = 0
F count(DUE < today + 30) = 0
T count(DUE < today + 30) = 1
T count(DUE < TODAY+30) == 1
T count(DUE > today - 5 and DUE < today + 300) = 2
- count(DUE < 12-31-2099) = 0
F count(DUE < 12/31/2099) = 0
T count(DUE < 31-DEC-2099) = 2
F count(ACTIVE.QTY2 > 6) = 0
T count(ACTIVE.QTY2 > 6) = 1
T count({ACTIVE.QTY2} > 6) = 1
T count(QTY2 > 6) = 1
T sum(ACTIVE.QTY2) = 10
- count(LAST < now()) = 0
F count(LAST < today + 1) = 0
- count(LAST < now() and STATUS = Closed) = 0
F count(TYPE!=N/A and STATUS!=N/A) = 0
T count(TYPE!=N/A and STATUS!=N/A) = 2
T count(TYPE=N/A) = 1
- case(count() > 0 and STATUS = /Open/, 1, 0) = 0
- count(STATSU = Open) = 0
- count(PI = LEAD) = 0
- count(PI = "LEAD") = 0
T count(PI = //LEAD//) = 0
T count(PI = {LEAD}) = 2
T count(PI != {LEAD}) = 1
T count(DONE = Active) = 1
T count(AMT > {QTY}) = 2
T count(BACK < {DUE}) = 2
- count(ODD = 500) = 0
F count(BAL = '$1,250.50') = 0
T count(BAL = 1250.5) = 1
T count(BAL < 0) = 1
T count(BAL = -500) = 1
T count(PCT >= 5) = 2
T count(PCT > 40%) = 1
- count(SMALL > 0.3) = 0
T count(SMALL > 0.3%) = 1
T count(STATUS = OPEN) = 2
T count(STATUS = /^op/) = 2
T count(STATUS != /^op/) = 1
T count(CODES = /^14|^06/) = 3
- count(CODES = /^'14'/) = 0
- count(STATUS = //'Open'//) = 0
T count(DUE:year = 2020) = 0
T count(PI:copies > 1) = 2
T count(AMT = 100-400) = 1
T count(AMT != 100-400) = 2
- count(AMT = 400-100) = 0
T count(AMT >= 100 and <= 400) = 1
T count(AMT <> 300) = 2
T count(AMT > 100, all) = 2
LIST
);
// a call in a call, whose answer lost its cents, its sign or its zero; a call of no rows; a number in parentheses
$skips('SC calls', $RS, $S, <<<'LIST'
F round(sum(A) / 3, 2) < 5
T round(sum(A) / 3, 2) = 11.67
F calc(max(MON) + 1) < 5
T calc(max(MON) + 1) = 10
- avg(A, STATUS = Nobody) < 5
- max(AMT, STATUS = Pending) > 1000
- min(AMT, STATUS = Pending) < 1000
- median(AMT, STATUS = Pending) = 0
- mode(PI, STATUS = Pending) != Lee
- lookup(PI, STATUS = Pending) != Lee
T sum(AMT, STATUS = Pending) < 5
T distinct(PI, STATUS = Pending) = 0
- count() != (3)
- count() = (3)
T count() = 3
F mode(PI) != "O'Brien"
T mode(PI) = O'Brien
F case(count() > 0, mode(PI), 'none') != "O'Brien"
F count(BAL = max(BAL)) = 0
T count(BAL = max(BAL)) = 1
T count(BAL < max(BAL) / 2) = 2
F calc(lookup(BAL, ID = 'P-1') * 2) < 5
T calc(lookup(BAL, ID = 'P-1') * 2) = 2501
F case(1 = 1, max(BAL), 0) < 5
T case(1 = 1, max(BAL), 0) = 1250.5
F mod(max(BAL), 100) = 1
T mod(max(BAL), 100) = 50.5
T round(max(BAL), 0) = 1251
T abs(min(BAL)) = 500
T min(BAL) = -500
T min(BAL) = (500)
T min(BAL) = '($500.00)'
- max(AMT) = (1500)
- floor(case(count() > 9, (2), (10))) < 5
- calc(case(1 = 1, (10), 2) + 1) < 5
- round((10), 0) > 5
- mod(10, (3)) = 1
- string(length, case(1 = 1, (10), 2)) = 4
T calc((5) + 3) = 8
- calc(1 / 0) = 0
- mod(5, 0) = 0
- sum(AMT) + sum(QTY) < 100
- sum(AMT) - sum(QTY) < 100
T calc(sum(AMT) - sum(QTY)) = 1841
T sum(AMT) <> 5
- count(STATUS = Open) = 0 and count() > 1
- count(STATUS = Open) = 0 or count() > 1
T count(STATUS = Open)
F count(STATUS = Late)
T 5 > 0
- Open
LIST
);
// days, not their letters: 9/1 stands before 12/1; percents; two texts, letter by letter as in case()
$skips('SC sides', $RS, $S, str_replace(array('@DAY', '@YEAR', '@IN10', '@OLD'), array(date('l'), date('Y'), $in(10, 'Y-m-d'), $in(-20, 'd-M-y')), <<<'LIST'
F max(DUE) < now()
T max(DUE) > now()
T max(BACK) < now()
T min(DUE) = @IN10
T min(DUE) = '@IN10'
T min(BACK) = @OLD
F min(DUE) != @IN10
T date_format(min(DUE), 'YYYY-MM-DD', '+30 days') > today+30
T date_diff(now(), min(BACK), days) > 15
T now('dddd') = '@DAY'
F now('dddd') != @DAY
T now('YYYY') = @YEAR
T max(PCT) = 45
T max(PCT) = 45%
T max(PCT) > 2
T max(PCT) > 0
- max(PCT) < 1
- max(PCT) < 0.4
- avg(SMALL) > 0.1
T mode(STATUS) = Open
T mode(STATUS) == "Open"
- mode(STATUS) = 'OPEN'
- mode(STATUS) != 'open'
F mode(STATUS) = 'Late'
T mode(STATUS) != "Active"
- mode(STATUS) != LEAD
- mode(STATUS) > Late
T case(count() > 0, 'yes', 'no') = yes
- case(count() > 0, 'yes', 'no') = 'Yes'
T string(uppercase, mode(STATUS)) = 'OPEN'
T '06' != '14'
F '1' = 0
T 'Ofc of Sponsored Programs' = 'Ofc of Sponsored Programs'
- max(DUE) > 5
- max(AMT) > 1/1/2026
LIST
));
// ...a line each for what no other line above needs: taken out, it gives most of these an answer that is not so (2026-12-25, setaside)
$RG = $enc(array(array('ID' => 'P-1', 'STATUS' => 'Open', 'PI' => 'O\'Brien', 'TITLE' => 'Smith, Ann', 'AMT' => '1500', 'QTY' => '7', 'PCT' => '45%', 'DUE' => '12/31/2099', 'MID' => date('Y-m-d') . ' 00:00:00', 'ZED' => '-05', 'KAY' => '5k', 'ODD' => '$ 500.00', 'ODD2' => '$ 500', 'MONTH' => 'Dec 2026', 'WD' => 'Fri', 'WD2' => 'Friday', 'FY' => 'FY26', 'PROP' => '2024-0007', 'NAME' => 'John  Smith', 'MIXED' => '12/31/2099', 'HTM' => '@@HTML<b>Open</b><i>Closed</i>', 'PLAN' => 'Open', 'STAGE' => 'In-Review', 'ACTIVE' => '@@JSON[{"PT_ID":"1","QTY2":"9","STN":"In Review","MIXN":"12/31/2099","DAYN":"12/31/2099"}]'),
    array('ID' => 'P-2', 'STATUS' => 'Open', 'PI' => 'Lee; Kim', 'TITLE' => 'Beta', 'AMT' => '300', 'QTY' => '2', 'PCT' => '5%', 'DUE' => '10/01/2020', 'MID' => '12/31/2099', 'ZED' => '3', 'KAY' => '20', 'ODD' => '$ 500.00', 'ODD2' => '$ 500', 'MONTH' => 'Dec 2026', 'WD' => 'Fri', 'WD2' => 'Friday', 'FY' => 'FY26', 'PROP' => '2024-0008', 'NAME' => 'John Smith', 'MIXED' => '5', 'HTM' => 'Late', 'PLAN' => 'Open', 'STAGE' => 'In Review', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'STATUS' => 'Closed', 'PI' => 'Lee', 'TITLE' => 'Gamma', 'AMT' => '50', 'QTY' => '', 'PCT' => '', 'DUE' => '', 'MID' => '', 'ZED' => '', 'KAY' => '', 'ODD' => '', 'ODD2' => '', 'MONTH' => '', 'WD' => '', 'WD2' => '', 'FY' => '', 'PROP' => '', 'NAME' => 'Lee', 'MIXED' => '', 'HTM' => '', 'PLAN' => 'In-Review', 'STAGE' => 'Done', 'ACTIVE' => '@@JSON[{"PT_ID":"2","QTY2":"1","STN":"Done","MIXN":"5","DAYN":"10/01/2020"}]'),
    array('ID' => 'P-4', 'STATUS' => '', 'PI' => '', 'TITLE' => '', 'AMT' => '20', 'QTY' => '1', 'PCT' => '', 'DUE' => '', 'MID' => '', 'ZED' => '', 'KAY' => '', 'ODD' => '', 'ODD2' => '', 'MONTH' => '', 'WD' => '', 'WD2' => '', 'FY' => '', 'PROP' => '', 'NAME' => 'Lee', 'MIXED' => '', 'HTM' => '', 'PLAN' => 'Star*', 'STAGE' => '', 'ACTIVE' => '@@JSON[]')));
$skips('SC gaps', $RG, $S, <<<'LIST'
F calc(0.1 + 0.2 - 0.3)
T calc(0.1 + 0.2) = 0.3
- count(ZED < 0) = 0
T count(MID < now()) = 0
- 1 = (count() > 1)
- Open = (count() > 1)
- max(PCT) < max(AMT)
- count(PCT < max(AMT)) = 2
- mode(ODD) != mode(ODD2)
- mode(MONTH) != 'December 2026'
- mode(WD) != Friday
- calc(1 / 3, 2) = 0.33
T calc(1 / 4, 2) = 0.25
T mod(0.3, 0.1) = 0
- count(DUE = 13/45/2026) = 0
- calc(5.5 % 2) = 1.5
T calc(5 % 2) = 1
- case((5), 1, 0) = 1
- case(Open or 1 = 1, 1, 0) = 1
- case(1 = 1 or 1 = 2 and 1 = 3, 1, 0) = 1
T case(1 = 1 or 1 = 2 or 1 = 3, 1, 0) = 1
- string(length, max(AMT, STATUS = Nobody)) = 0
- string(length, max(AMT, STATUS = Nobody)) < 5
- date_diff(now(), max(DUE, STATUS = Nobody), days) = 0
- string(uppercase, STATUS) = STATUS
T string(uppercase, Late) = LATE
- sum(KAY) = 20
- max(KAY) = 20
- max(MIXED) > 1/1/2020
- sum(DUE) = 0
T sum(AMT, all) = 1870
- lookup(PI, all) = O'Brien
- lookup(PI) = O'Brien
- avg(QTY2, STATUS = Nobody) < 5
T sum(QTY2, STATUS = Nobody) < 5
T avg(QTY2) = 5
T case(1 = 2, stddev(AMT, STATUS = Closed), 5) = 5
- stddev(AMT, STATUS = Closed) = 0
- mode(NAME) = 'John Smith'
- mode(NAME) != 'John Smith'
- lookup(STATUS, ID = P-4) != Open
T lookup(STATUS, ID = P-3) != Open
T mode(PLAN) != 'Star*'
- mode(PLAN) != 'In Review'
T case(1 = 2, rank(9, AMT), 5) = 5
- rank(9, AMT) = 20
T rank(-1, AMT) = 20
- count({STATSU} = Open) = 0
- count(HTM = Open) = 0
- count(AMT > {STATUS}) = 0
- count(WD = {WD2}) = 0
- count(AMT < max(AMT, STATUS = Nobody)) = 0
F count(DUE < 2999) = 0
T count(DUE < 2999) = 2
T count(DUE = 2099) = 1
T count(DUE = Dec 2099) = 1
- count(STAGE != 'In-Review') = 3
T count(STAGE = 'In-Review') = 2
- sum(AMT, STAGE != 'In-Review') > 5
- count(DUE:year = twenty) = 0
- count(PI:dsemi = 'Op*') = 0
T count(PI:dsemi = Lee) = 2
- count(STATUS = is) = 0
- count(STATUS = like Open) = 0
- count(STATUS = not) = 0
- count(WD = Friday) = 0
- count(FY = FY2026) = 0
T count(FY = FY27) = 0
T count(PROP = 2024-0123) = 0
T count(PROP = 2024-0007) = 1
- count(PROP = 20240007) = 0
T count(TITLE = `Smith, Ann`) = 1
T count(PI = `O'Brien`) = 1
- max(MIXN) > 5
- min(MIXN) = 5
- sum(DAYN) = 0
T max(DAYN) = 12/31/2099
- case(1 = 2, lookup(QTY2), 5) = 5
- count(STN != 'In-Review') = 1
T count(STN = 'In-Review') = 1
T count() = 4 // four rows
F count() > 4 // (none) today
T count(/* the open ones */ STATUS = Open) = 2
LIST
);
// a journal column has no number of its own; a row that lacks the column; and none of the lists makes PHP complain (a name no column has was looked up all the same)
store(array('rev' => array('P-1' => 'yes'))); $skips('SC journal', $RG, $SJ, "- sum(Dean's pick) = 0\n- distinct({Dean's pick}) = 0\n- max(Due by) != 5\nT count({Dean's pick} = yes) = 1");
$ragged = $RG; unset($ragged[1]['AMT']); $skips('SC ragged', $ragged, $S, "- count(AMT > 100) = 1\nT count(QTY > 1) = 2");
$said = array(); set_error_handler(function ($no, $m) use (&$said) { if (strpos($m, 'file_put_contents') === false) $said[] = $m; return true; });
foreach (array('count({STATSU} = Open) = 0', 'count(STATSU = Open) = 0', 'sum({NOSUCH}) = 0', 'count(AMT = {NOSUCH}) = 0', 'count(DUE:nosuch = 1) = 0', 'avg(AMT, STATUS = Nobody) < 5', 'max(DUE) > today', '') as $x) skip_($RG, $S, $x);
restore_error_handler(); ck('SC no complaint of PHP', array_values(array_unique($said)), array()); clean(); store(array()); marks(array()); notes(array());
// ...a recipient's own values: a text where one stands alone, the pattern's own part inside /.../ (it was /^'1402'/, which fits nothing)
$who = array('lname' => "O'Brien", 'dept' => "Dean's Office", 'ouc2d' => '14', 'ouc4d' => '1402', 'ouc6d' => '', 'oucs' => '1402|0601', 'pi_eligible' => 1, 'empl_status' => 'A');
foreach (array('count(CODES = /^{OUC4D}/) = 0' => false, 'count(CODES = /^{OUC4D}/) = 2' => true, 'count(CODES = /^{ouc2d}/) = 2' => true, 'count(CODES != /^{OUC4D}/) = 1' => true, 'count(CODES = //{OUC4D}//) = 2' => true, 'count(CODES = /^{OUCS}$/) = 3' => true, 'count(CODES = /^{OUCS}$/) = 0' => false,
    'count(CODES = {OUC4D}) = 2' => true, "count(CODES = '{OUC4D}') = 2" => true, 'count(CODES = "{OUC4D}") = 2' => true, 'count(CODES = { OUC4D }) = 2' => true, 'count(CODES = /^{OUC6D}/) = 0' => null, 'count(PI = {LNAME}) = 2' => true, 'count(PI = /^{LNAME}$/) = 2' => true, 'count(PI contains {LNAME}) = 2' => true, "count(PI = '{LNAME}') = 0" => false,
    "{OUC2D} != '06'" => true, "{OUC2D} = '14'" => true, '{PI_ELIGIBLE} = 0' => false, "{EMPL_STATUS} != 'A'" => false, "{DEPT} = \"Dean's Office\"" => true, "{DEPT} != 'Law'" => true, "{OUC6D} = '140201'" => false, 'count(STATUS = Open) > {PI_ELIGIBLE}' => true) as $q => $w)
    ck('SC recipient ' . $q, skip_($RS, $S, function_exists('_sr_condition_recipient_vars') ? _sr_condition_recipient_vars($q, $who) : _sr_substitute_recipient_vars_sql($q, $who)), $w);
// (2026-12-29, strcode) ...with a comment in it, whose marks are no text's: /* '24 */ put the name into //{LNAME}// as O''Brien, no row had it and the mail was held back. The answer is that without the comment
foreach (array("/* '24 */ count(PI = //{LNAME}// and STATUS = 'Open') = 0" => false, "/* '24 */ count(PI = //{LNAME}// and STATUS = 'Open') = 1" => true, "/* '24 */ count(PI = //{LNAME}//) = 2" => true, "/* the '24 list */ count(PI = {LNAME}) = 2" => true, "/* '24 */ count(PI = '{LNAME}') = 2" => true,
    "/* \"the list */ count(PI = //{LNAME}//) = 2" => true, "count(PI = /* '24 */ //{LNAME}//) = 2" => true, "count(PI = //{LNAME}// /* '24 */ and STATUS = 'Open') = 1" => true, "count(PI = //{LNAME}//) = 2 /* '24 */" => true, "// the '24 list\ncount(PI = //{LNAME}//) = 2" => true, "// the '24 list\ncount(PI = //{LNAME}// and STATUS = 'Open') = 1" => true, "count(PI = //{LNAME}//) = 2 // '24" => true,
    "/* don't send */ count(PI = //{LNAME}//) = 2" => true, "/* the PIs' rows */ count(PI = //{LNAME}//) = 2" => true, "/* '{LNAME}' */ count(PI = //{LNAME}//) = 2" => true, "/* '24\n and '25 */ {DEPT} = \"Dean's Office\"" => true, "count(PI = `O'Brien`) = 2 /* '24 */ and count(PI = //{LNAME}//) = 2" => null) as $q => $w)
    ck('SC recipient, a comment ' . $q, skip_($RS, $S, function_exists('_sr_condition_recipient_vars') ? _sr_condition_recipient_vars($q, $who) : _sr_substitute_recipient_vars_sql($q, $who)), $w);
// (in backticks it is a text: that one stays, sign for sign)
ck('SC recipient, no comment in backticks', _sr_condition_recipient_vars("/* '24 */ count(PI = //{LNAME}// and STATUS != `Open/* x */`) = 2", $who), " count(PI = //O'Brien// and STATUS != `Open/* x */`) = 2");
// ...one line in the task's log says what could not be read, from where on; none where there is an answer
foreach (array('count(not Open) = 0' => 'not Open) = 0', 'sum(AMT) - sum(QTY) < 100' => '- sum(QTY) < 100', 'count(STATSU = Open) = 0' => 'STATSU = Open) = 0', 'avg(A, STATUS = Nobody) < 5' => 'read one way throughout', 'count(STATUS = Late) = 0' => '') as $q => $w) {
    ob_start(); skip_($RS, $S, $q); $l = preg_grep('/Custom condition/', explode("\n", ob_get_clean())); ck('SC log ' . $q, $w === '' ? count($l) : array(count($l), strpos((string)reset($l), $w) !== false), $w === '' ? 0 : array(1, true));
}

// ---- FL: the report's flags are read once a request; asked for again under the report's row (a note's file, manage_journal.php), as saved now ----
$a = strpos($mj, "\nfunction journalReportStateFlags("); $b = strpos($mj, "\n}\n", (int)$a);
$GLOBALS['FLN'] = 0; $GLOBALS['FLM'] = 'thread';
function fl_read() { $GLOBALS['FLN']++; if ($GLOBALS['FLM'] === 'fail') throw new Exception('ORA-03113: end-of-file on communication channel (a test)'); if ($GLOBALS['FLM'] === '') return null; return '{"viewOptions":{"journalEnabled":true,"journalRowNotes":true,"journalNotesMode":"' . $GLOBALS['FLM'] . '"}}'; }
if ($a === false || $b === false) ck('FL', 'journalReportStateFlags is not found', '');
else {
    eval(str_replace(array('function journalReportStateFlags(', 'readClobViaOci8('), array('function fl_flags(', 'fl_read('), substr($mj, $a, $b - $a + 3)));
    $x = array(fl_flags(array('ID' => 7))['shared']); $GLOBALS['FLM'] = 'shared'; $x[] = fl_flags(array('ID' => 7))['shared']; $x[] = $GLOBALS['FLN'];
    $x[] = fl_flags(array('ID' => 7), true)['shared']; $x[] = fl_flags(array('ID' => 7))['shared']; $x[] = $GLOBALS['FLN'];
    ck('FL', $x, array(false, false, 1, true, true, 2));
    // ...a second look that fails, or finds nothing, leaves what was known (a report with a Shared note could get a second one)
    $y = array(); foreach (array('fail', '') as $m) { $GLOBALS['FLM'] = $m; $f = fl_flags(array('ID' => 7), true); $y[] = array($f['on'], $f['shared']); } $GLOBALS['FLM'] = 'thread'; $y[] = fl_flags(array('ID' => 7))['shared']; $y[] = fl_flags(array('ID' => 7), true)['shared'];
    $GLOBALS['FLM'] = 'fail'; $f = fl_flags(array('ID' => 8), true); $y[] = array($f['on'], $f['shared']);   // (never read before: no journal, as ever)
    ck('FL a read that fails', $y, array(array(true, true), array(true, true), true, false, array(false, false)));
}

// ---- CL: what one recipient's run could not read is not said of the next one's (the lines are execute_scheduled_report's own) ----
$a = strpos($src, "\nfunction execute_scheduled_report("); $a = strpos($src, "if (function_exists('_search_nested_qual')) _search_nested_qual(false);", (int)$a); $b = strpos($src, "// Default: Assume we cannot bypass permissions", (int)$a); $fresh = ($a && $b && $b - $a < 1200) ? substr($src, $a, $b - $a) : 'throw new Exception("not found");';
clean(); if (function_exists('journalGoneCols')) journalGoneCols(array()); $FC = array(array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Open'))));
$RC = array(array('ID' => 'P-1', 'AMT' => '1')); $SC = st($FC, array('journalEnabled' => false));
$one = skip_($RC, $SC, 'count(Status = Open) = 0'); $gone = count(journalGoneCols()); eval($fresh);
ck('CL', array($one, $gone > 0, journalGoneCols(), journalUnreadCols(), evaluate_custom_condition('count(Status = Open) = 0', array(), array(), 'standard', array())), array(null, true, array(), array(), true));

// ---- PN: ACTIVE.STATUS by its own name after the journal's Status was renamed, and with the journal off ----
$RP = array(array('ID' => 'P-1', 'AMT' => '1', 'ACTIVE' => '@@JSON[{"PT_ID":"1","STATUS":"Awarded"}]'), array('ID' => 'P-2', 'AMT' => '10', 'ACTIVE' => '@@JSON[{"PT_ID":"2","STATUS":"Done"}]'), array('ID' => 'P-3', 'AMT' => '100', 'ACTIVE' => '@@JSON[]'));
$SHO = array(array('key' => 'status', 'type' => 'text', 'label' => 'Status')); $REN = array(array('key' => 'status', 'type' => 'text', 'label' => 'Stage', 'oldLabels' => array('Status')));
foreach (array('shown' => st($SHO), 'renamed' => st($REN), 'off' => st($SHO, array('journalEnabled' => false))) as $k => $SP) {
    clean(); if (function_exists('journalGoneCols')) journalGoneCols(array()); store(array('status' => array('P-3' => 'Done')));
    foreach (array('ACTIVE.STATUS = Done' => 'P-2', '{ACTIVE.STATUS} != Done' => 'P-1 P-3', 'STATUS = Done' => $k === 'shown' ? 'P-3' : 'P-2') as $q => $w) {
        ck("PN $k $q", array(flt($RP, $SP, $q), send($RP, $SP, $q), hl($RP, $SP, $q), cnt($RP, $SP, $q)), array($w, $w, $w, (string)count(explode(' ', $w)))); }
    ck("PN $k group", gids(run($RP, array_merge($SP, array('groupBy' => 'ACTIVE.STATUS')))), '[Blank]: P-3 | Awarded: P-1 | Done: P-2');
}
clean(); if (function_exists('journalGoneCols')) journalGoneCols(array());
// a rename alone (the current names stay the same): the nested names are read again
$NEW = array(array('key' => 'status', 'type' => 'text', 'label' => 'Stage')); store(array('status' => array('P-3' => 'Done')));
ck('PN a rename alone', array(cnt($RP, st($NEW), 'ACTIVE.STATUS = Done'), cnt($RP, st($REN), 'ACTIVE.STATUS = Done')), array('0', '1')); clean();
// the names of one report's filter are not the next one's
flt($RP, st($REN), 'STATUS = Done'); clean(); ck('PN another report', _search_virtual_column_names($RP), array('PT_ID', 'STATUS'));

// ---- CE: a column that is "empty" reads its blank cells in a rule and a count(), as on the page and in the server's filter ----
$RE = array(array('ID' => 'R1', 'AMT' => '1', 'NOTE' => 'x'), array('ID' => 'R2', 'AMT' => '2', 'NOTE' => ''), array('ID' => 'R3', 'AMT' => '3', 'NOTE' => 'empty box')); $S = st(array(), array());
foreach (array('NOTE empty' => 'R2', 'NOTE contains empty' => 'R2', "NOTE contains 'empty'" => 'R2', 'NOTE contains "Empty"' => 'R2', "NOTE contains 'empty box'" => 'R3', "NOTE != 'empty'" => 'R1 R3') as $q => $w) ck('CE ' . $q, array(flt($RE, $S, $q), hl($RE, $S, $q), cnt($RE, $S, $q)), array($w, $w, (string)count(explode(' ', $w))));
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
