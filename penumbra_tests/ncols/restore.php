<?php
/**
 * ncols - an older version of a report restored: a Notes column it does not have is said, with its notes; a task that watches a Notes column
 * by any of its names is not called broken; and rows of PENUMBRA_JOURNAL put back into a table without NOTE_COL.
 *   server.py starts it: php -c ..\dbrestore\sqlite.ini restore.php <the app>
 */
ob_start(); require __DIR__ . '/head.php'; ob_end_clean();
$PASS = 0; $FAIL = 0;
function A2($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) { $PASS++; echo "ok   $id\n"; } else { $FAIL++; echo "BUG  $id   " . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE)) . "\n"; } }
$DBC = str_replace("\r\n", "\n", file_get_contents($app . '/db_connection.php'));
foreach (array('PenumbraOciException', 'PenumbraOciConnection', 'PenumbraOciStatement') as $cl) { $code = preg_match("/^class $cl\\b[^\\n{]*\\{/m", $DBC, $m) ? jf_lift($DBC, $m[0], true) : ''; if ($code !== '' && !class_exists($cl)) eval($code); }
$RS = str_replace("\r\n", "\n", file_get_contents($app . '/restore_server_report.php'));
$ask = jf_lift($RS, "if (empty(\$input['confirmed'])) {", true);
A2('lifted', $ask !== '' && strpos($ask, 'pnbNcOf') !== false, 'the question was not found');
$askFn = eval('return function ($input, $state_data, $before_state_decoded, $oracleConn, $report_id_num_for_audit, $short_id) { ' . $ask . ' };');
$q = function ($now, $then) use ($askFn) {
    ob_start(); try { $askFn(array(), json_encode($then), $now, new PenumbraOciConnection('oci', 'ieprd'), 100, 'jj'); } catch (JfExit $e) { }
    $j = json_decode((string)ob_get_clean(), true); $GLOBALS['DB']->endRequest(); $GLOBALS['DB']->fail = null;
    return ($j && ($j['status'] ?? '') === 'confirm') ? $j['warnings'] : array();
};
$st = function (array $vo) { return array('query' => 'SELECT * FROM T', 'viewOptions' => $vo + array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL_ID'))); };
$tag = function ($sig, $base) { return "\xE2\x90\x82" . $sig . "\xE2\x90\x83" . $base; };
$note = function ($rk, $col = null, $more = array()) { jf_note($more + array('SCOPE' => 'row', 'ROW_KEY' => $rk, 'NOTE_TEXT' => 'x', 'NOTE_COL' => $col)); };
$N = array('journalRowNotes' => true);
$C = function ($k, $l, $m = array()) { return $m + array('key' => $k, 'label' => $l); };
$two = $N + array('journalNotesMore' => array($C('n1a', 'PI feedback')));
$TAIL = ' off the report for everyone. ';
jf_reset(true); $GLOBALS['DB']->x('DELETE FROM PENUMBRA_JOURNAL');
$note('1'); $note('2'); $note('2', null, array('IS_PRIVATE' => 1)); $note('3', 'n1a'); $note('3', 'n1a', array('IS_PRIVATE' => 1)); $note($tag('OLD', '4'), 'n1a'); $note('x', null, array('SCOPE' => 'report', 'ROW_KEY' => null)); $note('9', 'n1a', array('REPORT_ID' => 200));
$w = $q($st($two), $st($N));
A2('one-column', $w === array('That version does not have the Notes column "PI feedback" (1 note): restoring it takes that column' . $TAIL . 'Its note is kept, and restoring the newer version brings it back; adding a column of the same name does not.'), $w);
$w = $q($st($two), $st(array('journalRowNotes' => true, 'journalNotesMore' => array($C('n1a', 'Feedback')))));
A2('renamed-there', $w === array(), $w);
$w = $q($st($two), $st(array('journalRowNotes' => true, 'journalNotesMore' => array($C('n1a', 'PI feedback', array('off' => true))))));
A2('taken-off-there', $w === array('That version does not have the Notes column "PI feedback" (1 note): restoring it takes that column' . $TAIL . 'Its note is kept, and restoring the newer version brings it back; so does adding it again.'), $w);
// all Notes columns: the first one comes back by adding Notes
$w = $q($st($N), $st(array()));
A2('the-first', $w === array('That version does not have the Notes column (2 notes): restoring it takes that column' . $TAIL . 'Its notes are kept, and restoring the newer version brings them back; so does adding it again.'), $w);
$w = $q($st($two), $st(array()));
A2('both', $w === array('That version does not have the Notes column (2 notes) and the Notes column "PI feedback" (1 note): restoring it takes these columns' . $TAIL . 'What they hold is kept, and restoring the newer version brings it back; adding columns of the same names does not, except for the Notes column.'), $w);
$w = $q($st($two + array('journalNotesLabel' => 'Dean')), $st(array()));
A2('the-first-renamed', count($w) === 1 && strpos($w[0], 'the Notes column "Dean" (2 notes) and the Notes column "PI feedback" (1 note)') !== false && strpos($w[0], 'except for the Notes column "Dean".') !== false, $w);
$w = $q($st($two), $st($two + array('journalNotesFirstOff' => true)));
A2('the-first-off-there', count($w) === 1 && strpos($w[0], 'does not have the Notes column (2 notes): ') !== false && strpos($w[0], 'so does adding it again.') !== false, $w);
// with a toggle that is gone too
$GLOBALS['DB']->x("INSERT INTO PENUMBRA_JOURNAL_TOGGLE (REPORT_ID, ROW_KEY, TOGGLE_KEY, STATE) VALUES (100, '1', 'done', 1)");
$w = $q($st($two + array('journalToggles' => array($C('done', 'Done')))), $st($N));
A2('beside-a-toggle', $w === array('That version does not have the toggle "Done" (1 mark) and the Notes column "PI feedback" (1 note): restoring it takes these columns' . $TAIL . 'What they hold is kept, and restoring the newer version brings it back; adding columns of the same names does not.'), $w);
A2('newer', $q($st($N), $st($two)) === array(), 'asked where the version brings the column back');
A2('nothing-in-it', $q($st($N + array('journalNotesMore' => array($C('n9', 'Empty')))), $st($N)) === array(), 'asked for a column without notes');
A2('off-now', $q($st($N + array('journalNotesMore' => array($C('n1a', 'PI feedback', array('off' => true))))), $st($N)) === array(), 'asked for a column that is not on the report');
// the journal off there: one question about all its notes, as ever; none by column
$w = $q($st($two), array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalEnabled' => false, 'journalKeyColumns' => array('PROPOSAL_ID')) + $two));
A2('journal-off', count($w) === 1 && strpos($w[0], 'switches the journal off, which hides this report') !== false && strpos($w[0], 'PI feedback') === false, $w);
// a table that has no NOTE_COL yet: all are the first's
$GLOBALS['DB']->fail = function ($sql) { return strpos($sql, 'NOTE_COL') !== false; };
$w = $q($st($two), $st(array()));
A2('before-the-column', $w === array('That version does not have the Notes column (3 notes): restoring it takes that column' . $TAIL . 'Its notes are kept, and restoring the newer version brings them back; so does adding it again.'), $w);
$GLOBALS['DB']->fail = function ($sql) { return strpos($sql, 'FROM PENUMBRA_JOURNAL ') !== false; };
A2('count-fails', $q($st($two), $st(array())) === array(), 'asked without a count');
foreach (array('text' => 'x', 'numbers' => array(1, 2), 'nulls' => array(null, array())) as $k => $odd) { $w = $q($st($two), $st($N + array('journalNotesMore' => $odd))); A2("odd-$k", count($w) === 1 && strpos($w[0], '"PI feedback"') !== false, $w); }

// ---- tasks that watch a column ----
class RtSt { private $rows; function __construct($r) { $this->rows = $r; } function bindValue() { } function execute() { return true; } function fetch($m = null) { return array_shift($this->rows) ?: false; } }
class RtDb { public $rows = array(); function prepare($sql) { return new RtSt($this->rows); } }
$a = strpos($RS, "                        \$pnbSql = isset(\$pnbNew['query'])"); $z = strpos($RS, "                    }\n                } catch (Throwable \$pnbWe) { }", (int)$a);
$block = eval('return function ($pnbNew, $oracleConn, $short_id) { $pnbWarn = array();' . "\n" . substr($RS, $a, $z - $a) . "\n" . 'return $pnbWarn; };');
$t = function ($vo, $cols) use ($block) { $db = new RtDb(); $db->rows = array(array('ID' => 51, 'TASK_TYPE' => 'EMAIL', 'SUBJECT' => 'Weekly', 'OPTIONS' => json_encode(array('change_columns' => $cols)))); return $block(array('query' => 'SELECT PROPOSAL_ID FROM T', 'viewOptions' => $vo + array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL_ID'))), $db, 'rt'); };
$V = array('journalRowNotes' => true, 'journalNotesLabel' => 'Dean', 'journalNotesOld' => array('Notes'), 'journalNotesMore' => array($C('n1a', "R\u{e9}ponse", array('oldLabels' => array('Feedback'))), $C('n2b', 'Gone', array('off' => true))));
A2('tasks-names', $t($V, array('DEAN', 'NOTES', 'DEAN LAST BY', 'LAST NOTE ON', "R\u{c9}PONSE", 'FEEDBACK', "R\u{c9}PONSE LAST ON", 'FEEDBACK LAST BY')) === array(), $t($V, array('DEAN', 'NOTES', 'DEAN LAST BY', 'LAST NOTE ON', "R\u{c9}PONSE", 'FEEDBACK', "R\u{c9}PONSE LAST ON", 'FEEDBACK LAST BY')));
$w = $t($V, array('GONE', 'DEAN')); A2('tasks-taken-off', count($w) === 1 && strpos($w[0], 'does not have: GONE.') !== false, $w);
$w = $t(array('journalRowNotes' => true), array('NOTES', 'LAST NOTE BY', 'DEAN')); A2('tasks-one-column', count($w) === 1 && strpos($w[0], 'does not have: DEAN.') !== false, $w);
echo "\nPASS: $PASS   FAIL: $FAIL\nRESULT: ", ($FAIL ? 'RED' : 'GREEN'), "\n";
