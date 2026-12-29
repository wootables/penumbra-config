<?php
// t_jfilter.php <build>: the filter texts the right-click menu writes for journal columns (p_jfilter.js), in the server's own search - scheduled
// emails and ?json=1 - must keep the same rows (2026-12-28, jfilter). Prints ok / BUG lines, then TOTAL.
$A = $argv[1]; error_reporting(E_ALL & ~E_DEPRECATED); mb_internal_encoding('UTF-8');
require $A.'/penumbra_search.php'; require $A.'/journal_export.php';
$cols = array('ID','Reviewed','Progress','Due','Next step','Next step set by','Notes');
$rows = array(); foreach (array(
 array('1','1','Waiting on PI','2026-12-25','Call the PI','lee','a note'), array('2','0','Done','2026-12-30','Ask "Jane" (est) and wait / see','pat',''),
 array('3','0','','','','',''), array('4','1','Withdrawn','2027-01-06','Call the PI','kim','')) as $r) $rows[] = array_combine($cols, $r);
$res = array('colNames'=>array('Reviewed'),'fieldOpts'=>array('PROGRESS'=>array('cur'=>array('DONE'=>'Done','WAITING ON PI'=>'Waiting on PI','WITHDRAWN'=>'Withdrawn'),'old'=>array())));
$cases = array("Reviewed = /^(?:\u{2611})$/"=>'1,4', "Reviewed = /^(?:\u{2610})$/"=>'2,3', "Reviewed = /^(?:\u{2611}|\u{2610})$/"=>'1,2,3,4', 'Progress = /^(?:Waiting on PI)$/'=>'1', 'Progress != /^(?:Waiting on PI)$/'=>'2,3,4', 'Progress = /^(?:)$/'=>'3', 'Progress != /^(?:)$/'=>'1,2,4',
 'Due >= 2026-12-30'=>'2,4','Due <= 2026-12-30'=>'1,2','Due = /^(?:2026-12-25)$/'=>'1','{Next step} = /^(?:Call the PI)$/'=>'1,4','{Next step} = /^(?:Ask "Jane" \(est\) and wait \x2F see)$/'=>'2','{Next step} != /^(?:Ask "Jane" \(est\) and wait \x2F see)$/'=>'1,3,4',
 '{Next step set by} = /^(?:lee)$/'=>'1','Notes != empty'=>'1','Notes = empty'=>'2,3,4',"Reviewed = /^(?:\u{2611})$/ and Due >= 2026-12-30"=>'4','Due >= 2026-12-26 and Due <= 2027-01-01'=>'2', 'Progress = /^(?:Done|Withdrawn)$/'=>'2,4', 'Progress = /^(?:Done|)$/'=>'2,3');
$bad = 0; foreach ($cases as $q=>$want) {
  $p = _journal_field_option_conditions(_journal_normalize_toggle_conditions(php_parse_search_query($q, $cols), $res), $res); $got = array();
  foreach ($rows as $r) if (php_evaluate_search_row($r, $p, $cols)) $got[] = $r['ID'];
  $ok = implode(',', $got) === $want; $n = isset($n) ? $n + 1 : 1; if (!$ok) $bad++;
  echo ($ok ? 'ok  ' : 'BUG  ') . 'JS-' . $n . ($ok ? '' : '  ' . $q . ': got ' . implode(',', $got) . ', want ' . $want) . "\n"; }
// the whole search, the data with a NOTES column of its own (the page then writes {__JOURNAL_NOTES}), and without one
foreach (array(true, false) as $own) {
  $res = array('colNames'=>array('REVIEWED'),'colMeta'=>array(array('key'=>'toggle1','name'=>'REVIEWED')),'keyUpper'=>array('ID'),'stateMap'=>array('toggle1'=>array('1'=>1)),'whoNames'=>array(),'whoMeta'=>array(),'whoMap'=>array(),
    'aliasMap'=>array(),'notesName'=>null,'notesMap'=>array('1'=>'budget'),'notesSearch'=>$own ? 'NOTES_2' : 'NOTES','notesCount'=>array('1'=>1),'fieldNames'=>array(),'fieldOpts'=>array());
  $data = array(); foreach (array('1','2','3') as $i) $data[] = $own ? array('ID'=>$i,'NOTES'=>$i==='2' ? 'x' : '') : array('ID'=>$i);
  $qs = array('{__JOURNAL_NOTES} != empty'=>'1', '{__JOURNAL_NOTES} = empty'=>'2,3', '{__JOURNAL_NOTES} = budget'=>'1', '(ID = 2 or {__JOURNAL_NOTES} != empty)'=>'1,2') + ($own ? array('NOTES = x'=>'2', 'NOTES != empty'=>'2') : array('Notes != empty'=>'1'));
  foreach ($qs as $q=>$want) { $got = implode(',', array_column(php_apply_search_filter($data,'standard',$q,null,$res),'ID')); $ok = $got === $want; $n++; $cases[] = 1; if (!$ok) $bad++; echo ($ok ? 'ok  ' : 'BUG  ') . 'JS-' . $n . ($ok ? '' : "  $q: got $got, want $want") . "\n"; }
}
echo 'TOTAL pass=' . (count($cases) - $bad) . ' fail=' . $bad . "\n"; exit($bad ? 1 : 0);
