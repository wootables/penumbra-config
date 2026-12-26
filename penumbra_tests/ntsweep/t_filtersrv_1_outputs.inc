<?php
// ---- outputs-1: what people typed into a text or lookup column is text, never markup ----
$F1 = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo')), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer'),
    array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'A <b>'), array('id' => 'o2', 'label' => 'Done'))));
$T1 = array('P-1' => 'Email Jane Smith <jsmith@ncsu.edu>', 'P-2' => '<TBD>', 'P-3' => 'Call the PI', 'P-4' => 'R&D <50k', 'P-5' => 'a < b > c', 'P-6' => '');
$R1 = array(); $i = 0;
foreach ($T1 as $id => $t) { $i++; $R1[] = array('ID' => $id, 'AMT' => (string)pow(10, $i - 1), 'DEPT' => $i <= 3 ? 'A' : 'B', 'TITLE' => $id === 'P-3' ? '<b>Big</b> deal' : ($id === 'P-6' ? '@@HTML<i>Slim</i> deal' : 'n')); }
clean();
$v = $T1; unset($v['P-6']);
store(array('step' => $v, 'rev' => array('P-1' => "2\x1FSmith, Jane <jsmith@ncsu.edu>"), 'stat' => array('P-2' => 'o1', 'P-3' => 'o2')));
$S1 = st($F1, array('journalToggleWho' => true));
foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $k => $fn) {
    ck("O1-$k-contains", $fn($R1, $S1, 'Next step contains jsmith@ncsu.edu'), 'P-1');
    ck("O1-$k-tag", $fn($R1, $S1, 'Next step = "<TBD>"'), 'P-2');
    ck("O1-$k-empty", $fn($R1, $S1, 'Next step = empty'), 'P-6');
    ck("O1-$k-notempty", $fn($R1, $S1, 'Next step != empty'), 'P-1 P-2 P-3 P-4 P-5');
    ck("O1-$k-lookup", $fn($R1, $S1, 'Reviewer contains ncsu.edu'), 'P-1');
    ck("O1-$k-lookupeq", $fn($R1, $S1, 'Reviewer = "Smith, Jane <jsmith@ncsu.edu>"'), 'P-1');
    ck("O1-$k-less", $fn($R1, $S1, 'Next step = "a < b > c"'), 'P-5');
    ck("O1-$k-regex", $fn($R1, $S1, 'Next step /@ncsu\.edu/'), 'P-1');
    ck("O1-$k-pick", $fn($R1, $S1, 'Status contains "<b>"'), 'P-2');
    ck("O1-$k-old", $fn($R1, $S1, 'Todo contains jsmith'), 'P-1');
    ck("O1-$k-word", $fn($R1, $S1, 'jsmith@ncsu.edu'), 'P-1');
    ck("O1-$k-notword", $fn($R1, $S1, '!= "a < b > c"'), 'P-1 P-2 P-3 P-4 P-6');
    // a database cell keeps its reading: its tags are markup
    ck("O1-$k-cell", $fn($R1, $S1, 'TITLE = "Big deal"'), 'P-3');
    ck("O1-$k-cellhtml", $fn($R1, $S1, 'TITLE = "Slim deal"'), 'P-6');
    ck("O1-$k-plain", $fn($R1, $S1, 'Next step = "R&D <50k"'), 'P-4');
}
ck('O1-hl', hl($R1, $S1, 'Next step contains jsmith@ncsu.edu'), 'P-1');
ck('O1-hl-empty', hl($R1, $S1, 'Next step = empty'), 'P-6');
ck('O1-hl-lookup', hl($R1, $S1, 'Reviewer contains ncsu.edu'), 'P-1');
ck('O1-hl-cell', hl($R1, $S1, 'TITLE = "Big deal"'), 'P-3');
ck('O1-count', (string)cnt($R1, $S1, 'Next step contains jsmith@ncsu.edu'), '1');
ck('O1-count-empty', (string)cnt($R1, $S1, 'Next step = empty'), '1');
ck('O1-count-cell', (string)cnt($R1, $S1, 'TITLE = "Big deal"'), '1');
ck('O1-skip', skip_($R1, $S1, 'count(Next step contains jsmith@ncsu.edu) = 1'), true);
ck('O1-skip-tag', skip_($R1, $S1, 'count(Next step = "<TBD>") = 1'), true);
ck('O1-skip-empty', skip_($R1, $S1, 'count(Next step = empty) = 1'), true);
ck('O1-pivot', pv($R1, $S1, 'Next step contains jsmith@ncsu.edu'), 'A=1  B=0  Grand Total=1');
ck('O1-pivot-empty', pv($R1, $S1, 'Next step = empty'), 'A=0  B=100,000  Grand Total=100,000');
// the group-summary filter's row conditions
$G1 = array_merge($S1, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum')));
ck('O1-sum', send($R1, $G1, 'Next step contains jsmith@ncsu.edu and Sum of AMT > 0'), 'A: P-1');
ck('O1-group', send($R1, $G1, 'Next step = empty'), 'B: P-6');
// the notes, sent along or not: a "<b>" in one is text, and so is a "&lt;b&gt;" somebody typed in another
$keepN = isset($GLOBALS['DB']['notes']) ? $GLOBALS['DB']['notes'] : null;
notes(array('P-1' => 'write <b> here', 'P-2' => 'write &lt;b&gt; here'));
foreach (array('sent' => true, 'kept' => false) as $k => $sent) {
    $SN1 = $S1; $SN1['viewOptions']['journalRowNotes'] = true; $SN1['viewOptions']['journalNotesExport'] = $sent;
    ck("O1-notes-$k-task", flt($R1, $SN1, 'Notes contains "<b>"'), 'P-1');
    ck("O1-notes-$k-count", (string)cnt($R1, $SN1, 'Notes contains "<b>"'), '1');
    ck("O1-notes-$k-typed", (string)cnt($R1, $SN1, 'Notes contains "&lt;b"'), '1');
    ck("O1-notes-$k-skip", skip_($R1, $SN1, 'count(Notes contains "<b>") = 1'), true);
    ck("O1-notes-$k-pivot", pv($R1, $SN1, 'Notes contains "<b>"'), $k === 'sent' ? pv($R1, $SN1, 'ID = P-1') : 'A=1  B=0  Grand Total=1');
    ck("O1-notes-$k-empty", (string)cnt($R1, $SN1, 'Notes = empty'), (string)(count($R1) - 2));
}
if ($keepN === null) unset($GLOBALS['DB']['notes']); else $GLOBALS['DB']['notes'] = $keepN;
// the next report's own column of that name is a database column again
$next = array(array('ID' => 'P-1', 'NEXT STEP' => '<b>Go</b>'));
flt($R1, $S1, 'Next step = empty');
ck('O1-next', ids(php_apply_search_filter($next, 'standard', 'NEXT STEP = Go')), 'P-1');
run($R1, $S1); run($next, array('viewOptions' => array()));
ck('O1-next-send', ids(php_apply_search_filter($next, 'standard', 'NEXT STEP = Go')), 'P-1');
ck('O1-next-count', (string)cnt($next, array('viewOptions' => array()), 'NEXT STEP = Go'), '1');
