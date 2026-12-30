<?php
// usage: t_restoretasks.php <app dir>: the restore's question about a task's columns (integrations-11, vfull_defs x-1). The block
// is lifted from restore_server_report.php and run over a stand-in database that holds the tasks.
error_reporting(E_ALL & ~E_DEPRECATED);
$app = $argv[1]; $n = 0; $bad = 0;
function A($id, $ok, $d = '') { global $n, $bad; $n++; if (!$ok) $bad++; echo ($ok ? '  PASS  ' : '  FAIL  '), str_pad($id, 18), ($ok ? '' : ' ' . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE))), "\n"; }
$src = str_replace("\r\n", "\n", file_get_contents($app . '/restore_server_report.php'));
require_once $app . '/journal_export.php';   // (2026-12-28, ncols) journalNotesColumns(): the report's Notes columns, as the page has them loaded
$a = strpos($src, "                        \$pnbSql = isset(\$pnbNew['query'])");
$z = strpos($src, "                    }\n                } catch (Throwable \$pnbWe) { }", (int)$a);
A('RT-lifted', $a !== false && $z !== false, 'the block was not found');
if ($bad) exit(1);
class RtSt { private $rows; function __construct($r) { $this->rows = $r; } function bindValue() { } function execute() { return true; } function fetch($m = null) { return array_shift($this->rows) ?: false; } }
class RtDb { public $rows = array(); function prepare($sql) { return new RtSt($this->rows); } }
$block = eval('return function ($pnbNew, $oracleConn, $short_id) { $pnbWarn = array();' . "\n" . substr($src, $a, $z - $a) . "\n" . 'return $pnbWarn; };');
$q = function ($vo, $opt, $sql = 'SELECT PROPOSAL_ID, AMOUNT FROM T') use ($block) {
    $db = new RtDb(); $db->rows = array(array('ID' => 51, 'TASK_TYPE' => 'EMAIL', 'SUBJECT' => 'Weekly', 'OPTIONS' => json_encode($opt)));
    return $block(array('query' => $sql, 'viewOptions' => $vo), $db, 'rt');
};
$on = array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL_ID'));
$tg = array('journalToggles' => array(array('key' => 'done', 'label' => 'Complete', 'oldLabels' => array('Done'))));
$fd = array('journalFields' => array(array('type' => 'pick', 'key' => 'status', 'label' => 'Status', 'options' => array()), array('type' => 'text', 'key' => 'nextstep', 'label' => 'Next step', 'oldLabels' => array('To do')),
    array('type' => 'lookup', 'key' => 'rev'), array('type' => 'date', 'key' => 'due', 'label' => "Fällig")));
$ch = function ($c, $k = 'change_columns') { return array($k => $c); };
A('RT-field', $q($on + $fd, $ch(array('STATUS', 'AMOUNT', 'NEXT STEP', 'REVIEWER', 'FÄLLIG'))) === array(), $q($on + $fd, $ch(array('STATUS', 'AMOUNT', 'NEXT STEP', 'REVIEWER', 'FÄLLIG'))));
A('RT-toggle', $q($on + $tg, $ch(array('COMPLETE'))) === array(), 'a toggle was called missing');
A('RT-old-name', $q($on + $tg + $fd, $ch(array('DONE', 'TO DO'))) === array(), $q($on + $tg + $fd, $ch(array('DONE', 'TO DO'))));
// a toggle's and a pick list's are "X by" / "X on", a date's, text's and lookup's "X set by" / "X set on" (the page's names)
$w = $q($on + $tg + $fd, $ch(array('COMPLETE BY', 'DONE ON', 'STATUS BY', 'STATUS ON', 'NEXT STEP SET ON', 'FÄLLIG SET BY', 'REVIEWER SET ON')));
A('RT-who-when', $w === array(), $w);
A('RT-notes', $q($on + array('journalRowNotes' => true), $ch(array('NOTES'))) === array(), 'Notes was called missing');
A('RT-old-single', $q($on + array('journalToggle' => array('label' => 'Reviewed')), $ch(array('REVIEWED'))) === array(), 'the single toggle of old was called missing');
A('RT-ignored', $q($on, $ch(array('!AMOUNT', 'PROPOSAL_ID', ' !NOPE'))) === array(), $q($on, $ch(array('!AMOUNT', 'PROPOSAL_ID', ' !NOPE'))));
$W = 'Scheduled task #51 (EMAIL, "Weekly") names columns that version does not have: ';
$w = $q($on + $fd, $ch(array('STATUS', 'SPONSOR')));
A('RT-gone', count($w) === 1 && strpos($w[0], $W . 'SPONSOR. A database dump drops') === 0, $w);
$w = $q($on, $ch(array('STATUS')));
A('RT-no-column', count($w) === 1 && strpos($w[0], $W . 'STATUS. ') === 0, $w);
$w = $q(array('journalEnabled' => false) + $fd, $ch(array('STATUS')));
A('RT-journal-off', count($w) === 1 && strpos($w[0], $W . 'STATUS. ') === 0, $w);
$w = $q($on, $ch(array('NOTES')));
A('RT-notes-off', count($w) === 1 && strpos($w[0], $W . 'NOTES. ') === 0, $w);
$w = $q($on, $ch(array('SPONSOR'), 'snap_change_columns'));
A('RT-older-list', count($w) === 1 && strpos($w[0], $W . 'SPONSOR. ') === 0, $w);
A('RT-newer-wins', $q($on, array('change_columns' => array('AMOUNT'), 'snap_change_columns' => array('SPONSOR'))) === array(), 'the older list was read beside the newer');
$w = $q($on + $fd, array('dbdump_columns_custom' => array('AMOUNT', '!X', array('name' => 'SPONSOR'))));
A('RT-dump', count($w) === 1 && strpos($w[0], $W . '!X, SPONSOR. ') === 0, $w);
A('RT-star', $q($on, $ch(array('SPONSOR')), 'SELECT * FROM T') === array(), 'asked for a query with a star');
echo "\n", $n - $bad, ' pass, ', $bad, " fail\n"; exit($bad ? 1 : 0);
