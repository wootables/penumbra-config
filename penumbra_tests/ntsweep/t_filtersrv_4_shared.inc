<?php
// ---- notes-10 + x-2: rows that share a key: not marked, no value, no notes ----
clean();
$FS = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
$RS = array(array('ID' => 'A1', 'N' => '1', 'AMT' => '1', 'DEPT' => 'A'), array('ID' => 'A1', 'N' => '2', 'AMT' => '10', 'DEPT' => 'A'),
    array('ID' => 'A2', 'N' => '3', 'AMT' => '100', 'DEPT' => 'B'), array('ID' => 'A3', 'N' => '4', 'AMT' => '1000', 'DEPT' => 'B'),
    array('ID' => '', 'N' => '5', 'AMT' => '10000', 'DEPT' => 'B'), array('ID' => '', 'N' => '6', 'AMT' => '100000', 'DEPT' => 'B'));
store(array('step' => array('A1' => 'call', 'A2' => 'mail')));
marks(array('done' => array('A1', 'A2')));
notes(array('A1' => 'budget is late', 'A2' => 'budget is fine'));
$SS = st($FS, array('journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'journalToggleWho' => true, 'journalRowNotes' => true, 'journalNotesExport' => true));
$all = 'A1/1 A1/2 A2/3 A3/4 /5 /6';
foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $k => $fn) {
    ck("N10-$k-contains", $fn($RS, $SS, 'Notes contains budget'), 'A2/3');
    ck("N10-$k-eq", $fn($RS, $SS, 'Notes = budget'), 'A2/3');
    ck("N10-$k-gt", $fn($RS, $SS, 'Notes > 0'), 'A2/3');
    ck("N10-$k-empty", $fn($RS, $SS, 'Notes = empty'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("N10-$k-word", $fn($RS, $SS, 'budget'), 'A2/3');
    ck("X2-$k-on", $fn($RS, $SS, "Done = \xE2\x98\x91"), 'A2/3');
    ck("X2-$k-off", $fn($RS, $SS, "Done = \xE2\x98\x90"), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-offword", $fn($RS, $SS, 'Done = unchecked'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-noton", $fn($RS, $SS, 'Done != checked'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-notoff", $fn($RS, $SS, 'Done != unchecked'), 'A2/3');
    ck("X2-$k-num", $fn($RS, $SS, 'Done > 0'), 'A2/3');
    ck("X2-$k-num0", $fn($RS, $SS, 'Done < 1'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-by", $fn($RS, $SS, 'Done by = lee'), 'A2/3');
    ck("X2-$k-value", $fn($RS, $SS, 'Next step = empty'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-valueword", $fn($RS, $SS, 'call'), '');
}
$RSh = array(); foreach ($RS as $r) { $r['TITLE'] = 'R' . $r['N']; $RSh[] = $r; }
/** a highlight rule's rows by TITLE (the IDs repeat here) */
$hlT = function ($rows, $state, $c) { $x = array(); foreach ($rows as $r) { $r['K'] = $r['ID']; $x[] = $r; } 
    $state['columnOrder'] = array('#', 0, 1, 2, 3, 4); $state['visibleColumns'] = array('#', 0, 1, 2, 3, 4);
    $state['columnHighlights'] = array('ID' => array(array('id' => 'h1', 'w' => $c, 'css' => 'background-color: #ff0000', 'row' => false)));
    $h = email(run($rows, $state)); $hit = array();
    preg_match_all('~<tr style=\'background-color: ([^;]*);[^\']*\'>(.*?)</tr>~s', $h, $m, PREG_SET_ORDER);
    foreach ($m as $q) { $id = preg_match('~>(R\d)<~', $q[2], $i) ? $i[1] : '?'; if (stripos($q[0], 'ff0000') !== false) $hit[] = $id; }
    return implode(' ', $hit); };
ck('X2-hl-off', $hlT($RSh, $SS, 'Done = unchecked'), 'R1 R2 R4 R5 R6');
ck('X2-hl-on', $hlT($RSh, $SS, 'Done = checked'), 'R3');
ck('X2-hl-noton', $hlT($RSh, $SS, 'Done != checked'), 'R1 R2 R4 R5 R6');
ck('X2-count-off', (string)cnt($RS, $SS, 'Done = unchecked'), '5');
ck('X2-count-on', (string)cnt($RS, $SS, 'Done = checked'), '1');
ck('X2-skip-off', skip_($RS, $SS, 'count(Done = unchecked) = 5'), true);
ck('X2-pivot-off', pv($RS, $SS, 'Done = unchecked'), 'A=11  B=111,000  Grand Total=111,011');
ck('N10-count', (string)cnt($RS, $SS, 'Notes contains budget'), '1');
ck('N10-count-gt', (string)cnt($RS, $SS, 'Notes > 0'), '1');
ck('N10-count-empty', (string)cnt($RS, $SS, 'Notes = empty'), '5');
ck('N10-skip', skip_($RS, $SS, 'count(Notes = budget) = 1'), true);
// ...and with the notes left out of what is sent
$SN = $SS; $SN['viewOptions']['journalNotesExport'] = false;
ck('N10-in-count', (string)cnt($RS, $SN, 'Notes contains budget'), '1');
ck('N10-in-count-gt', (string)cnt($RS, $SN, 'Notes > 0'), '1');
ck('N10-in-filter', flt($RS, $SN, 'Notes contains budget'), 'A2/3');
ck('N10-in-send', send($RS, $SN, 'Notes contains budget'), 'A2/3');
foreach (array('t' => 'flt', 'a' => 'api', 's' => 'send') as $k => $fn) {
    ck("X2-$k-isempty", $fn($RS, $SS, 'Done = empty'), 'A1/1 A1/2 A3/4 /5 /6');
    ck("X2-$k-notempty", $fn($RS, $SS, 'Done != empty'), 'A2/3');
}
ck('N10-pivot', pv($RS, $SS, 'Notes = budget'), 'A=0  B=100  Grand Total=100');
$GS = array_merge($SS, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => 'AMT', 'type' => 'sum')));
ck('X2-sum-off', send($RS, $GS, 'Done = unchecked and Sum of AMT > 0'), 'A: A1,A1 | B: A3,,');
ck('N10-sum', send($RS, $GS, 'Notes contains budget and Sum of AMT > 0'), 'B: A2');
ck('N10-group', send($RS, $GS, 'Notes contains budget'), 'B: A2');
// what goes out stays blank for them
$rS = run($RS, $SS); $cS = array(); foreach ($rS['data'] as $r) $cS[] = $r['DONE'] . '|' . (isset($r['NEXT STEP']) ? $r['NEXT STEP'] : '') . '|' . (isset($r['NOTES']) ? (strpos($r['NOTES'], 'budget') !== false ? 'n' : $r['NOTES']) : '-');
ck('X2-cells', implode(' ', $cS), '|| || 1|mail|n 0|| 0|| 0||');
$fS = apply_search_filter_via_raw(run($RS, $SS), 'Done = unchecked'); $cS = array(); foreach ($fS['data'] as $r) $cS[] = $r['N'] . ':' . $r['DONE'];
ck('X2-cells-kept', implode(' ', $cS), '1: 2: 4:0 5:0 6:0');
// no shared key: nothing changes
$RU = array($RS[0], $RS[2], $RS[3]);
ck('X2-plain-on', flt($RU, $SS, 'Done = checked'), 'A1/1 A2/3');
ck('N10-plain', flt($RU, $SS, 'Notes contains budget'), 'A1/1 A2/3');
