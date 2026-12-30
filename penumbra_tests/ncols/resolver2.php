<?php
// One question that is remembered for the whole process (is NOTE_COL there), so each answer has a run of its own:
//   php resolver2.php DIR no | err | errno      no: the column is not there; err: no answer to the question, the read works;
//                                               errno: no answer, and the column is not there: the notes are unread, never mixed
$argv[2] = $argv[2]; $how = $argv[2];
$src = file_get_contents(__DIR__ . '/resolver.php');
$src = substr($src, strpos($src, "ini_set('display_errors'"), strpos($src, "if (\$MODE === 'same')") - strpos($src, "ini_set('display_errors'"));
eval($src);
$GLOBALS['DB']['notecol'] = ($how === 'err');
$GLOBALS['DB']['fail'] = ($how === 'no') ? '' : 'check';
$GLOBALS['DB']['notes'] = array(note(11, 'P-1', 'first col', 'pat', '2026-12-01 08:00:00'), note(13, 'P-1', 'budget cut', 'kim', '2026-12-03 08:00:00', null, 'nabc'));
$st = array('viewOptions' => array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalRowNotes' => true, 'journalNotesExport' => true,
    'journalNotesMore' => array(array('key' => 'nabc', 'label' => 'PI feedback', 'mode' => 'thread', 'export' => false))));
$c = $ROWS; $r = journalExportToggleColumns('x', $st, $c);
if ($how === 'no') $ok = $r['whoNames'] === array('NOTES') && strpos($c[0]['NOTES'], 'first col') !== false;   // (its notes are all of one column then)
elseif ($how === 'err') $ok = $r['whoNames'] === array('NOTES') && strpos($c[0]['NOTES'], 'first col') !== false && strpos($c[0]['NOTES'], 'budget') === false;
else $ok = $r['resolver'] === null && isset(journalUnreadCols()['NOTES']) && !isset($c[0]['NOTES']);
// asked again at once, as a run with several outputs does: the same answer (no answer is not a "no")
$two = journalHasNoteColColumn(); if ($two !== ($how !== 'no') || journalHasNoteColColumn() !== $two) $ok = false;
echo $ok ? "ok   check answered '$how'\nRESULT: GREEN\n" : "FAIL check answered '$how' " . json_encode(array($r['whoNames'], $c[0], journalUnreadCols())) . "\nRESULT: RED\n";
