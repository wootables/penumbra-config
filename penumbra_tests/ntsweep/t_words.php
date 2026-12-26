<?php
// t_words.php <app dir made by ag/group/mkapp.py>: a plain word in an email's rules and count() conditions reads what people typed
// about a row - text and lookup columns, notes - and nothing else of the journal, as on the page (2026-12-23, ntsweep)
require __DIR__ . '/boot_group.php';
$PASS = 0; $FAIL = 0;
function A($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) $PASS++; else $FAIL++; echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($ok ? '' : ' - ' . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE))) . "\n"; }
$US = "\x1f";
$F = array(array('type' => 'text', 'key' => 'nextstep', 'label' => 'Next step'), array('type' => 'lookup', 'key' => 'reviewer', 'label' => 'Reviewer', 'source' => 'P.NAME:ID', 'strict' => false),
           array('type' => 'pick', 'key' => 'status', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Budget review'), array('id' => 'o2', 'label' => 'Done'))));
$rows = array(); for ($i = 1; $i <= 6; $i++) $rows[] = array('ID' => (string)$i, 'TITLE' => 'Row ' . $i);
$cols = array('ID', 'TITLE');
$setup = function ($vo = array(), $top = array()) use ($F, $rows, $US) {
    t_store(array('nextstep' => array(1 => 'Ask the budget office', 3 => 'Budget is <50k'), 'reviewer' => array(4 => '001234' . $US . 'Budgetson, Lee'), 'status' => array(2 => 'o1', 5 => 'o2')));
    return t_run($rows, t_state($F, $vo, $top));
};
$setup();
$c = function ($cond) use ($rows, $cols) { return _snippet_count(array($cond), $rows, $cols); };
A('W-count', $c('budget') === '3', 'budget: ' . $c('budget'));
A('W-markup', $c('"<50k"') === '1', '"<50k": ' . $c('"<50k"'));
A('W-lookup-id', $c('001234') === '0' && $c('Budgetson') === '1', $c('001234') . ' ' . $c('Budgetson'));
A('W-pick-out', $c('review') === '0' && $c('Done') === '0' && $c('jdoe') === '0', $c('review') . ' ' . $c('Done') . ' ' . $c('jdoe'));
A('W-not', $c('!= "Ask the budget office"') === '5', $c('!= "Ask the budget office"'));
A('W-own', $c('"Row 3"') === '1' && $c('Status = Done') === '1' && $c('Next step = empty') === '4', $c('"Row 3"') . ' ' . $c('Status = Done') . ' ' . $c('Next step = empty'));
// a rule on a table's row, which carries the columns: read once, as it is
$r = array('ID' => '1', 'TITLE' => 'Row 1', 'Next step' => 'Ask the budget office');
A('W-rule', evaluate_format_condition($r, parse_format_condition('budget', array('ID', 'TITLE', 'Next step'))) === true && evaluate_format_condition(array('ID' => '6', 'TITLE' => 'Row 6'), parse_format_condition('budget', $cols)) === false);
// a column the saved layout hides stays out, as on the page
$st = $setup(array(), array('columnOrder' => array('ID', 'TITLE', 'Reviewer', 'Status'), 'hiddenColumns' => array('Next step')));
$GLOBALS['penumbra_jrn_hidden'] = array('cols' => array('ID'), 'names' => array('Next step' => true), 'map' => array());
A('W-hidden', $c('budget') === '1', 'hidden: ' . $c('budget'));
// the notes
$setup();
$jt = _snippet_journal_toggles(); $jt['notesSearch'] = 'Notes'; $jt['notesMap'] = array('6' => 'The budget came back signed'); $jt['notesCount'] = array('6' => 1); _snippet_journal_toggles($jt);
A('W-notes', $c('signed') === '1' && $c('budget') === '4' && $c('= signed') === '1' && $c('!= signed') === '5', $c('signed') . ' ' . $c('budget') . ' ' . $c('= signed') . ' ' . $c('!= signed'));
// rows that share a key hold nothing of their own
$dup = array_merge($rows, array(array('ID' => '1', 'TITLE' => 'Row 1b')));
t_store(array('nextstep' => array(1 => 'Ask the budget office'))); t_run($dup, t_state($F));
A('W-shared-key', _snippet_count(array('budget'), $dup, $cols) === '0', _snippet_count(array('budget'), $dup, $cols));
_snippet_journal_toggles(false);
A('W-no-journal', $c('budget') === '0' && $c('Row') === '6', $c('budget') . ' ' . $c('Row'));
echo "TOTAL pass=$PASS fail=$FAIL\n";
