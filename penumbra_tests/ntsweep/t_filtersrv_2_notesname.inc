<?php
// ---- outputs-4: a column whose name ends in "notes" is not the journal's Notes ----
clean();
$F4 = array(array('key' => 'mn', 'type' => 'text', 'label' => 'Meeting notes'), array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
$R4 = array(); for ($i = 1; $i <= 4; $i++) $R4[] = array('ID' => "P-$i", 'AMT' => (string)pow(10, $i - 1), 'DEPT' => $i <= 2 ? 'A' : 'B', 'AWARD NOTES' => $i == 2 ? 'late' : '', 'TITLE' => $i == 4 ? 'see Notes = late' : 't');
store(array('mn' => array('P-1' => 'call', 'P-2' => 'mail'), 'step' => array('P-3' => 'Notes')));
notes(array('P-3' => 'budget is late', 'P-1' => 'fine'));
$on = st($F4, array('journalRowNotes' => true)); $off = st($F4, array('journalRowNotes' => false));
foreach (array('on' => $on, 'off' => $off) as $k => $s) {
    ck("O4-$k-hl-typed", hl($R4, $s, 'Meeting notes = "call"'), 'P-1');
    ck("O4-$k-hl-data", hl($R4, $s, 'AWARD NOTES = late'), 'P-2');
    ck("O4-$k-hl-contains", hl($R4, $s, 'Meeting notes contains mai'), 'P-2');
    ck("O4-$k-hl-braces", hl($R4, $s, '{Meeting notes} = "call"'), 'P-1');
    ck("O4-$k-hl-value", hl($R4, $s, 'TITLE = "see Notes = late"'), 'P-4');
    ck("O4-$k-hl-word", hl($R4, $s, 'Next step = Notes'), 'P-3');
    ck("O4-$k-count", (string)cnt($R4, $s, 'Meeting notes = "call"'), '1');
    ck("O4-$k-count-data", (string)cnt($R4, $s, 'AWARD NOTES = late'), '1');
    ck("O4-$k-count-braces", (string)cnt($R4, $s, '{Meeting notes} = "call"'), '1');
    ck("O4-$k-skip", skip_($R4, $s, 'count(Meeting notes = "call") = 1'), true);
    ck("O4-$k-skip-none", skip_($R4, $s, 'count(AWARD NOTES = never) = 0'), true);
    ck("O4-$k-pivot", pv($R4, $s, 'Meeting notes = "call"'), 'A=1  B=0  Grand Total=1');
    ck("O4-$k-pivot-data", pv($R4, $s, 'AWARD NOTES = late'), 'A=10  B=0  Grand Total=10');
}
// a rule or a call that does read the journal's Notes stays as it was: left out of the e-mail; NaN when row notes are off
foreach (array('gt' => 'Notes > 0', 'eq' => 'Notes = budget', 'has' => 'Notes contains budget', 'braces' => '{Notes} != empty', 'quoted' => '{"Notes"} = budget', 'mix' => 'Meeting notes = "call" or Notes > 0', 'group' => '(Notes > 0 or AMT > 5) and AMT > 0', 'right' => 'TITLE = {Notes}') as $k => $c) {
    ck("O4-notes-hl-$k", hl($R4, $on, $c), '');
}
ck('O4-notes-count-on', (string)cnt($R4, $on, 'Notes contains budget'), '1');
ck('O4-notes-count-on2', (string)cnt($R4, $on, 'Notes > 0'), '2');
foreach (array('gt' => 'Notes > 0', 'eq' => 'Notes = budget', 'braces' => '{Notes} = empty', 'has' => 'Notes contains budget', 'group' => '(Notes > 0 or AMT > 5)', 'lower' => 'notes>0') as $k => $c) {
    ck("O4-notes-off-$k", (string)cnt($R4, $off, $c), 'NaN');
}
ck('O4-notes-off-sum', (string)(function () use ($R4, $off) { $r = run($R4, $off); return _snippet_dispatch('sum', array('AMT', 'Notes > 0'), $r['data'], array_keys($r['data'][0]), 'standard'); })(), 'NaN');
ck('O4-notes-off-skip', skip_($R4, $off, 'count(Notes > 0) > 0'), null);
// a data column called NOTES is the report's own, with row notes on (the journal's is NOTES_2 then) and off
$R4b = array(); foreach ($R4 as $i => $r) { $r['NOTES'] = $i == 1 ? 'late' : ($i == 2 ? 'ok' : ''); $R4b[] = $r; }
foreach (array('on' => $on, 'off' => $off) as $k => $s) {
    ck("O4-own-$k-hl", hl($R4b, $s, 'NOTES = late'), 'P-2');
    ck("O4-own-$k-count", (string)cnt($R4b, $s, 'NOTES = late'), '1');
    ck("O4-own-$k-skip", skip_($R4b, $s, 'count(NOTES != empty) = 2'), true);
}
// ...and a nested table's NOTES (read as its own column)
$R4c = array(array('ID' => 'P-1', 'AMT' => '1', 'ACT' => '@@JSON[{"PT":"1","NOTES":"late"}]'), array('ID' => 'P-2', 'AMT' => '2', 'ACT' => '@@JSON[{"PT":"2","NOTES":"ok"}]'));
ck('O4-nested-off-count', (string)cnt($R4c, $off, 'NOTES = late'), '1');
// a report without a journal: no Notes at all
ck('O4-nojournal-count', (string)cnt($R4, array('viewOptions' => array()), 'Notes > 0'), 'NaN');
ck('O4-nojournal-hl', hl($R4, array('viewOptions' => array()), 'AWARD NOTES = late'), 'P-2');
