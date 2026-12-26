<?php
// ---- table-3: a journal column on the right of a comparison ----
clean();
$F3 = array(array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer', 'oldLabels' => array('Owner')), array('key' => 'due', 'type' => 'date', 'label' => 'Due'), array('key' => 'start', 'type' => 'date', 'label' => 'Start'),
    array('key' => 'step', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Next action')));
$R3 = array(array('ID' => 'R1', 'PI_NAME' => 'Lee, Ann', 'END_DATE' => '2026-06-30', 'AMT' => '1', 'FLAGNO' => '1', 'NOTE' => 'R&amp;D <50k'), array('ID' => 'R2', 'PI_NAME' => 'Lee, Ann', 'END_DATE' => '2026-06-30', 'AMT' => '10', 'FLAGNO' => '0', 'NOTE' => 'x'),
    array('ID' => 'R3', 'PI_NAME' => 'Smith, Jo', 'END_DATE' => '2026-06-30', 'AMT' => '100', 'FLAGNO' => '0', 'NOTE' => ''), array('ID' => 'R4', 'PI_NAME' => '', 'END_DATE' => '', 'AMT' => '1000', 'FLAGNO' => '1', 'NOTE' => 'y'));
store(array('rev' => array('R1' => "1\x1FLee, Ann", 'R2' => "2\x1FSmith, Jo", 'R4' => "2\x1FSmith, Jo"), 'due' => array('R1' => '2026-05-01', 'R2' => '2026-08-01', 'R4' => '2026-07-15'), 'start' => array('R1' => '2026-04-01', 'R2' => '2026-09-01', 'R4' => '2026-07-01'),
    'step' => array('R1' => 'R&D <50k', 'R2' => 'z')));
marks(array('done' => array('R1', 'R3')));
$S3 = st($F3, array('journalToggles' => array(array('key' => 'done', 'label' => 'Done', 'oldLabels' => array('Complete'))), 'journalToggleWho' => true));
$Q3 = array('eq' => array('{PI_NAME} = {Reviewer}', 'R1'), 'ne' => array('{PI_NAME} != {Reviewer}', 'R2 R3 R4'), 'dates' => array('{Due} < {Start}', 'R2'), 'data' => array('{END_DATE} < {Due}', 'R2'), 'ge' => array('{Due} >= {Start}', 'R1 R4'),
    'toggle' => array('{FLAGNO} = {Done}', 'R1 R2'), 'old' => array('{PI_NAME} = {Owner}', 'R1'), 'oldtoggle' => array('{FLAGNO} = {Complete}', 'R1 R2'), 'oldboth' => array('({PI_NAME} = {Owner} or {PI_NAME} = nobody)', 'R1'), 'typed' => array('NOTE = {Next step}', 'R1 R3'), 'oldtyped' => array('{NOTE} = {Next action} and NOTE != empty', 'R1'));
foreach ($Q3 as $k => $q) {
    foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $l => $fn) ck("T3-$l-$k", $fn($R3, $S3, $q[0]), $q[1]);
    ck("T3-hl-$k", hl($R3, $S3, $q[0]), $q[1]);
    ck("T3-count-$k", (string)cnt($R3, $S3, $q[0]), (string)count(explode(' ', $q[1])));
}
$G3 = array_merge($S3, array('groupBy' => 'FLAGNO', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum')));
ck('T3-sum-old', send($R3, $G3, '{PI_NAME} = {Owner} and Sum of AMT > 0'), '1: R1');
ck('T3-pivot-old', pv($R3, $S3, '{PI_NAME} = {Owner}', 'FLAGNO'), '0=0  1=1  Grand Total=1');
// an old name the data has a column of its own by stays that column's
$R3b = array(); foreach ($R3 as $r) { $r['OWNER'] = $r['ID'] === 'R3' ? 'Smith, Jo' : 'nobody'; $R3b[] = $r; }
ck('T3-own', flt($R3b, $S3, '{PI_NAME} = {Owner}'), 'R3');
ck('T3-own-count', (string)cnt($R3b, $S3, '{PI_NAME} = {Owner}'), '1');
// "Send only when", which reads the condition the way count() does
ck('T3-skip', skip_($R3, $S3, 'count({PI_NAME} = {Reviewer}) = 1'), true);
ck('T3-skip-old', skip_($R3, $S3, 'count({PI_NAME} = {Owner}) = 1'), true);
