<?php
// ---- defs-1: a journal column named like a nested table's sub-column is read by the bare name, the sub-column by TABLE.COLUMN ----
clean();
$FD = array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Not started'), array('id' => 'o3', 'label' => 'Done'))),
    array('key' => 'role', 'type' => 'text', 'label' => 'Role', 'oldLabels' => array('PT_ID')), array('key' => 'site', 'type' => 'date', 'label' => 'Site'));
$RD = array(array('ID' => 'P-1', 'AMT' => '1', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[{"PT_ID":"1","STATUS":"Awarded","ROLE":"PI","FLAG":"x","FLAG BY":"zed"}]'),
    array('ID' => 'P-2', 'AMT' => '10', 'DEPT' => 'A', 'ACTIVE' => '@@JSON[]'),
    array('ID' => 'P-3', 'AMT' => '100', 'DEPT' => 'B', 'ACTIVE' => '@@JSON[{"PT_ID":"2","STATUS":"Done","ROLE":"Co-PI","FLAG":"y","FLAG BY":"lee"}]'));
store(array('status' => array('P-1' => 'o3', 'P-2' => 'o3'), 'role' => array('P-1' => 'Lead reviewer', 'P-2' => 'Lead reviewer')));
marks(array('flag' => array('P-2')));
$SD = st($FD, array('journalToggles' => array(array('key' => 'flag', 'label' => 'Flag')), 'journalToggleWho' => true));
foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $k => $fn) {
    ck("D1-$k-pick", $fn($RD, $SD, 'Status = Done'), 'P-1 P-2');
    ck("D1-$k-pickne", $fn($RD, $SD, 'Status != Done'), 'P-3');
    ck("D1-$k-empty", $fn($RD, $SD, 'Status = empty'), 'P-3');
    ck("D1-$k-braces", $fn($RD, $SD, '{Status} = Done'), 'P-1 P-2');
    ck("D1-$k-text", $fn($RD, $SD, 'Role = "Lead reviewer"'), 'P-1 P-2');
    ck("D1-$k-toggle", $fn($RD, $SD, "Flag = \xE2\x98\x91"), 'P-2');
    ck("D1-$k-toggleoff", $fn($RD, $SD, 'Flag = unchecked'), 'P-1 P-3');
    ck("D1-$k-by", $fn($RD, $SD, 'Flag by = lee'), 'P-2');
    ck("D1-$k-sub", $fn($RD, $SD, 'ACTIVE.STATUS = Done'), 'P-3');
    ck("D1-$k-subbraces", $fn($RD, $SD, '{ACTIVE.STATUS} = Awarded'), 'P-1');
    ck("D1-$k-subby", $fn($RD, $SD, '{ACTIVE.FLAG BY} = lee'), 'P-3');
    ck("D1-$k-row", $fn($RD, $SD, '__ROW ACTIVE.STATUS = Done and ACTIVE.ROLE = "Co-PI"'), 'P-3');
    ck("D1-$k-rowmix", $fn($RD, $SD, '__ROW Status = Done and ACTIVE.ROLE = "PI"'), 'P-1');
    ck("D1-$k-other", $fn($RD, $SD, 'PT_ID = 2'), 'P-3');      // an OLD name of Role: the nested table's own column keeps it
    ck("D1-$k-word", $fn($RD, $SD, 'Awarded'), 'P-1');            // a bare word still reads the nested table
}
ck('D1-hl', hl($RD, $SD, 'Status = Done'), 'P-1 P-2');
ck('D1-hl-sub', hl($RD, $SD, 'ACTIVE.STATUS = Done'), 'P-3');
ck('D1-count', (string)cnt($RD, $SD, 'Status = Done'), '2');
ck('D1-count-sub', (string)cnt($RD, $SD, 'ACTIVE.STATUS = Done'), '1');
ck('D1-count-empty', (string)cnt($RD, $SD, 'Status = empty'), '1');
ck('D1-count-toggle', (string)cnt($RD, $SD, 'Flag = checked'), '1');
ck('D1-skip', skip_($RD, $SD, 'count(Status = Done) = 2'), true);
ck('D1-skip-sub', skip_($RD, $SD, 'count(ACTIVE.STATUS = Done) = 1'), true);
ck('D1-skip-text', skip_($RD, $SD, 'count(Role = "Lead reviewer") = 2'), true);
ck('D1-pivot', pv($RD, $SD, 'Status = Done'), 'A=11  B=0  Grand Total=11');
ck('D1-pivot-sub', pv($RD, $SD, 'ACTIVE.STATUS = Done'), 'A=0  B=100  Grand Total=100');
$GD = array_merge($SD, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum')));
ck('D1-sum', send($RD, $GD, 'Status = Done and Sum of AMT > 0'), 'A: P-1,P-2');
ck('D1-sum-sub', send($RD, $GD, 'ACTIVE.STATUS = Done and Sum of AMT > 0'), 'B: P-3');
ck('D1-group', gids(run($RD, array_merge($SD, array('groupBy' => 'Status')))), 'Done: P-1,P-2 | [Blank]: P-3');
// the next task, without the journal, reads its own nested STATUS by the bare name again
run($RD, $SD); send($RD, $SD, 'Status = Done');
ck('D1-next', send($RD, array('viewOptions' => array()), 'STATUS = Done'), 'P-3');
ck('D1-next-names', implode(',', _search_virtual_column_names($RD)), 'PT_ID,STATUS,ROLE,FLAG,FLAG BY');
// two reports over the same rows in one run, one with the journal: a skip condition of each reads its own
$n0 = array('viewOptions' => array());
ck('D1-next-skip', json_encode(array(skip_($RD, $SD, 'count(Status = Done) = 2'), skip_($RD, $n0, 'count(STATUS = Done) = 1'), skip_($RD, $SD, 'count(Status = Done) = 2'), skip_($RD, $SD, 'count(ACTIVE.STATUS = Done) = 1'))), '[true,true,true,true]');
// a report whose journal has no such name: as before
$SX = st(array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step')));
ck('D1-plain', send($RD, $SX, 'STATUS = Done'), 'P-3');
ck('D1-plain-hl', hl($RD, $SX, 'STATUS = Done'), 'P-3');
