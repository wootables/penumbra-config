<?php
// t_dateopts.php <build> [--phrases]: the server half of a date column's options (2026-12-28, dateopts): the write rule against a saved
// definition (journalReportStateFlags, journalFieldWriteRefusal lifted, the state a stand-in). --phrases: only what the server reads the
// phrases of PHRASES as, as JSON: t_dateopts.py gives them to the page. Prints ok / BUG lines, then TOTAL.
date_default_timezone_set('America/New_York');
$src = file_get_contents($argv[1].'/manage_journal.php');
foreach (array('journalSanitizeToggleKey','journalReportStateFlags','journalFieldDayLimit','journalFieldDayRefusal','journalFieldWriteRefusal') as $fn) {
  $i = strpos($src, "function $fn("); if ($i === false) { echo "no $fn\n"; continue; } $j = strpos($src, "\n}\n", $i);
  eval(str_replace('__DIR__', var_export($argv[1], true), substr($src, $i, $j + 3 - $i)));
}
define('JOURNAL_FIELD_DATE_RE', '/^(19[0-9]{2}|20[0-9]{2}|2100)-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/D'); define('JOURNAL_FIELD_TEXT_MAX', 500); define('JOURNAL_FIELD_VALUE_RE', '/^o[1-9][0-9]{0,3}$/D');
const PHRASES = '["TODAY","today","TODAY+90","TODAY-30","SYSDATE+1","NOW-1","NOW()","TODAY() + 5","TODAY+36500","yesterday","tomorrow","first day of this month","last day of this month","last day of next month","last day of last month","first day of next quarter","last day of this quarter","last day of this year","first day of next year","last day of this fiscal year","first day of next fiscal year","2 weeks from now","6 months from now","1 month ago","1 year ahead","18 months ahead","100 years ago","next friday","last monday","next monday","last day of last quarter","3 days ago from today","2026-12-31","2027-02-29","this fiscal year","fiscal year","hello","May","2 fiscal years ago","last day of 2 fiscal years ahead","1950-01-01","2050-06-30"]';
if (in_array('--phrases', $argv, true)) { $o = array(); foreach (json_decode(PHRASES, true) as $x) $o[$x] = journalFieldDayLimit($x); echo json_encode($o); exit(0); }
function readClobViaOci8($a,$b,$c,$id) { return $GLOBALS['ST'][$id]; }
function journalCallerCanEditReport($r,$u,$a) { return $GLOBALS['ED']; }
$mk = function($f){ return json_encode(array('viewOptions'=>array('journalEnabled'=>true,'journalKeyColumns'=>array('A'),'journalFields'=>array(array('key'=>'due','type'=>'date','label'=>'Due')+$f)))); };
$ST = array(1=>$mk(array()), 2=>$mk(array('min'=>'TODAY','max'=>' TODAY+90 ')), 3=>$mk(array('max'=>'2026-12-31','picks'=>array('today'))), 4=>$mk(array('min'=>'','max'=>array('x'))), 5=>'{"encrypted":true,"content":"x","journal":true}', 6=>$mk(array('min'=>'nonsense')));
$d = function($n){ return date('Y-m-d', strtotime("$n day 12:00")); }; $bad = 0; $n = 0;
$t = function($what,$got,$ok) use (&$bad,&$n) { $n++; if (!$ok) $bad++; echo ($ok ? 'ok  ' : 'BUG  ') . "DR-$n $what" . ($ok ? '' : '  ' . var_export($got, true)) . "\n"; };
foreach (array(true,false) as $ED) {
  $GLOBALS['ED'] = $ED; $R = function($id,$v){ return journalFieldWriteRefusal(array('ID'=>$id),'due',$v,'u',false); };
  $t('no limits', $x=$R(1,array('1999-01-01')), $x===null); $t('in', $x=$R(2,array($d(0),$d(90),null)), $x===null);
  $t('over', $x=$R(2,array($d(5),$d(95))), is_string($x) && strpos($x,'Due takes no day after ')===0); $t('under', $x=$R(2,array($d(-5))), is_string($x) && strpos($x,'Due takes no day before ')===0);
  $t('clear', $x=$R(2,array(null)), $x===null); $t('an undo (nothing asked)', $x=$R(2,array()), $x===null);
  $t('fixed', $x=$R(3,array('2027-01-01')), is_string($x) && strpos($x,'after Dec 31, 2026')!==false); $t('fixed edge', $x=$R(3,array('2026-12-31')), $x===null);
  $t('bad shapes limit nothing', $x=$R(4,array('1999-01-01')), $x===null); $t('encrypted', $x=$R(5,array('1999-01-01')), $x===null); $t('nonsense', $x=$R(6,array('1999-01-01')), $x===null);
  $t('not a day', $x=$R(2,array('2026-02-31')), is_string($x) && strpos($x,'not a date')!==false);
}
$f = journalReportStateFlags(array('ID'=>1)); $t('no new keys without limits', $f['fields'], $f['fields']['due']===array('type'=>'date','label'=>'Due','options'=>array()));
$g = function($def,$iso){ return journalFieldDayRefusal($def + array('label' => 'Due'), $iso); };
$t('a moving limit has a day to spare', $x=$g(array('max'=>'TODAY+10'), $d(11)), $x===null); $t('and no more', $x=$g(array('max'=>'TODAY+10'), $d(12)), is_string($x));
$t('the other way', $x=$g(array('min'=>'TODAY'), $d(-1)), $x===null); $t('no more there either', $x=$g(array('min'=>'TODAY'), $d(-2)), is_string($x)); $t('a fixed one has none', $x=$g(array('min'=>'2026-01-01'), '2025-12-31'), is_string($x));
// where the month has changed already, 'last day of this month' is a month on: that reader's day is let through (the rule against a stand-in
// calendar: December here, January at the first place to see a day; and December still at the last one)
$i = strpos($src, 'function journalFieldDayRefusal('); eval(str_replace(array('journalFieldDayRefusal', 'journalFieldDayLimit'), array('edgeRefusal', 'edgeLimit'), substr($src, $i, strpos($src, "\n}\n", $i) + 3 - $i)));
function edgeLimit($x) { if (preg_match('/^\d/', $x)) return $x; $z = date_default_timezone_get(); $jan = $z === 'Pacific/Kiritimati' || ($GLOBALS['HERE'] === 'jan' && $z !== 'Etc/GMT+12'); return $x === 'end' ? ($jan ? '2027-01-31' : '2026-12-31') : ($jan ? '2027-01-01' : '2026-12-01'); }
$e = function($k,$v,$iso){ return edgeRefusal(array($k=>$v,'label'=>'Due'), $iso); };
$HERE = 'dec'; $t('the next month, begun elsewhere', $x=$e('max','end','2027-01-31'), $x===null); $t('not past it', $x=$e('max','end','2027-02-01'), is_string($x));
$HERE = 'jan'; $t('the last month, not over elsewhere', $x=$e('min','start','2026-12-01'), $x===null); $t('not before it', $x=$e('min','start','2026-11-30'), is_string($x));
$t('the clock is put back', date_default_timezone_get(), date_default_timezone_get()==='America/New_York');
echo 'TOTAL pass=' . ($n - $bad) . ' fail=' . $bad . "\n"; exit($bad ? 1 : 0);
