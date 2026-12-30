<?php
// t_whowhen.php <build>: the who and when columns, each column by its own tick, and the row notes' two (2026-12-28, whowhen).
//   WW-*  journal_export.php's resolver and rows: the names, the order, the values, for a report saved before (one switch for
//         all) and since;  WN-*  Last note by / Last note on: whose, when, never a private thread's;  WA-*  ?json=1's words.
// The build's own code on a stand-in for the two tables. Prints ok / BUG lines, then TOTAL.
error_reporting(E_ALL);
$D = rtrim(str_replace('\\', '/', $argv[1]), '/'); $PASS = $FAIL = 0; $NOTES = array(); $PRIV = true; $READFAIL = false; $UNREAD = array(); $SQL = array();
function A($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) $PASS++; else $FAIL++; echo ($ok ? 'ok  ' : 'BUG  ') . $id . ($ok ? '' : '  ' . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE))) . "\n"; }
function queryViaOci8($sql, $b = array()) {
    global $NOTES, $PRIV, $READFAIL, $SQL; $SQL[] = $sql;
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (preg_match('/FROM PENUMBRA_JOURNAL j/', $sql)) {
        if ($READFAIL) throw new Exception('ORA-03113: end-of-file on communication channel');
        // as the statement asks: no flagged note, none of a thread that holds one; oldest first
        $flag = array(); foreach ($NOTES as $n) if (!empty($n['IS_PRIVATE'])) $flag[$n['PARENT_ID'] ?: $n['ID']] = 1;
        $r = array_values(array_filter($NOTES, function ($n) use ($flag) { return empty($flag[$n['PARENT_ID'] ?: $n['ID']]); }));
        usort($r, function ($a, $b) { return strcmp($a['CREATED_AT'], $b['CREATED_AT']) ?: $a['ID'] - $b['ID']; });
        return $r;
    }
    if (preg_match('/STATE = 1/', $sql)) return array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => '1', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-10-02'), array('TOGGLE_KEY' => 'seen', 'ROW_KEY' => '2', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-10-03'));
    if (preg_match('/STATE = 2/', $sql)) return array(array('TOGGLE_KEY' => 'status', 'ROW_KEY' => '1', 'FIELD_VALUE' => 'o1', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-01'),
        array('TOGGLE_KEY' => 'due', 'ROW_KEY' => '2', 'FIELD_VALUE' => '2026-12-31', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-11-02'));
    return array();
}
require $D . '/journal_export.php';
$rf = new ReflectionFunction('journalExportToggleResolver');
$ROWS = array(array('ID' => '1', 'NAME' => 'Ada'), array('ID' => '2', 'NAME' => 'Bo'), array('ID' => '3', 'NAME' => 'Cy'));
$T = function ($w = array(), $x = array()) { return array(array('key' => 'done', 'label' => 'Done') + $w, array('key' => 'seen', 'label' => 'Seen') + $x); };
$F = function ($w = array(), $x = array()) { return array(array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Open'))) + $w, array('key' => 'due', 'type' => 'date', 'label' => 'Due') + $x); };
$N = 0;
function out($vo, $rows = null) {   // [the added columns in the output's order, the rows]
    global $ROWS, $N; $N++; $r = $rows === null ? $ROWS : $rows; $had = array_keys($r[0]);
    $jt = journalExportToggleColumns('rep' . $N, array('viewOptions' => $vo + array('journalKeyColumns' => array('ID'), 'journalEnabled' => true)), $r);
    return array('jt' => $jt, 'cols' => array_values(array_diff(array_keys($r[0]), $had)), 'rows' => $r);
}
$W = array('who' => true); $H = array('when' => true);

// ---- each column by its own
$o = out(array('journalToggles' => $T($W, $H), 'journalFields' => $F($H, $W)));
A('WW-names', $o['cols'] === array('DONE', 'SEEN', 'DONE BY', 'SEEN ON', 'STATUS', 'STATUS ON', 'DUE', 'DUE SET BY'), $o['cols']);
A('WW-values', $o['rows'][0]['DONE BY'] === 'pat' && $o['rows'][1]['SEEN ON'] === '2026-10-03' && $o['rows'][0]['STATUS ON'] === '2026-11-01' && $o['rows'][1]['DUE SET BY'] === 'pat' && $o['rows'][2]['DONE BY'] === '', $o['rows']);
$o = out(array('journalToggles' => $T(), 'journalFields' => $F()));
A('WW-none', $o['cols'] === array('DONE', 'SEEN', 'STATUS', 'DUE'), $o['cols']);
$old = out(array('journalToggles' => $T(), 'journalFields' => $F(), 'journalToggleWho' => true)); $new = out(array('journalToggles' => $T($W + $H, $W + $H), 'journalFields' => $F($W + $H, $W + $H)));
A('WW-old-switch', $old['cols'] === array('DONE', 'SEEN', 'DONE BY', 'DONE ON', 'SEEN BY', 'SEEN ON', 'STATUS', 'STATUS BY', 'STATUS ON', 'DUE', 'DUE SET BY', 'DUE SET ON') && $old['rows'] === $new['rows'], array($old['cols'], $new['cols']));
$o = out(array('journalToggles' => $T(), 'journalFields' => $F(array(), $W)));
A('WW-field-alone', $o['cols'] === array('DONE', 'SEEN', 'STATUS', 'DUE', 'DUE SET BY') && $o['rows'][1]['DUE SET BY'] === 'pat', $o);
$t = $T($W); $t[0]['oldLabels'] = array('Taken'); $o = out(array('journalToggles' => $t)); $res = $o['jt']['resolver'];
A('WW-old-name', journalExportCanonicalCol('Taken by', $res) === 'DONE BY' && journalExportCanonicalCol('Taken on', $res) === null, array(journalExportCanonicalCol('Taken by', $res), journalExportCanonicalCol('Taken on', $res)));
A('WW-unread', array_keys(journalUnreadNames(array('journalToggles' => $T($W), 'journalFields' => $F(array(), $H), 'journalRowNotes' => true, 'journalNotesWhen' => true), array('ID'), array('toggles', 'fields', 'notes'))) === array('DONE', 'DONE BY', 'SEEN', 'STATUS', 'DUE', 'DUE SET ON', 'NOTES', 'LAST NOTE ON'),
    journalUnreadNames(array('journalToggles' => $T($W), 'journalFields' => $F(array(), $H), 'journalRowNotes' => true, 'journalNotesWhen' => true), array('ID'), array('toggles', 'fields', 'notes')));

// ---- the row notes' two
$note = function ($id, $rk, $by, $at, $parent = 0, $priv = 0) { return array('ID' => $id, 'ROW_KEY' => $rk, 'NOTE_TEXT' => 'note ' . $id, 'CREATED_BY' => $by, 'AUTHOR_NAME' => ucfirst($by), 'PARENT_ID' => $parent ?: null, 'ATTACH_NAME' => null, 'IS_PRIVATE' => $priv, 'CREATED_AT' => $at); };
$NOTES = array($note(1, '1', 'kim', '2026-10-01 08:00:00'), $note(2, '1', 'pat', '2026-10-02 09:00:00', 1), $note(3, '2', 'lee', '2026-10-03 10:00:00'), $note(4, '2', 'pat', '2026-10-09 10:00:00', 0, 1), $note(5, '2', 'kim', '2026-10-10 10:00:00', 4), $note(6, '3', 'lee', '2026-10-04 10:00:00', 0, 1));
$both = array('journalRowNotes' => true, 'journalNotesWho' => true, 'journalNotesWhen' => true);
$o = out($both + array('journalNotesExport' => true, 'journalToggles' => $T($W), 'journalFields' => $F()));
A('WN-order', $o['cols'] === array('DONE', 'SEEN', 'DONE BY', 'STATUS', 'DUE', 'NOTES', 'LAST NOTE BY', 'LAST NOTE ON'), $o['cols']);
A('WN-listed', $o['jt']['whoNames'] === array('DONE BY', 'STATUS', 'DUE', 'NOTES', 'LAST NOTE BY', 'LAST NOTE ON'), $o['jt']['whoNames']);
A('WN-newest', $o['rows'][0]['LAST NOTE BY'] === 'pat' && $o['rows'][0]['LAST NOTE ON'] === '2026-10-02', $o['rows'][0]);
A('WN-private', $o['rows'][1]['LAST NOTE BY'] === 'lee' && $o['rows'][1]['LAST NOTE ON'] === '2026-10-03' && $o['rows'][2]['LAST NOTE BY'] === '' && $o['rows'][2]['LAST NOTE ON'] === '', array_slice($o['rows'], 1));
$o = out($both);
A('WN-alone', $o['cols'] === array('LAST NOTE BY', 'LAST NOTE ON') && $o['rows'][1]['LAST NOTE BY'] === 'lee', $o['cols']);
$o = out(array('journalRowNotes' => true, 'journalNotesWhen' => true)); A('WN-one', $o['cols'] === array('LAST NOTE ON'), $o['cols']);
$o = out(array('journalNotesWho' => true, 'journalNotesWhen' => true, 'journalToggles' => $T())); A('WN-notes-off', $o['cols'] === array('DONE', 'SEEN'), $o['cols']);
$o = out(array('journalRowNotes' => true, 'journalToggles' => $T(), 'journalToggleWho' => true)); A('WN-old-switch', !preg_grep('/^LAST NOTE/', $o['cols']), $o['cols']);
$o = out($both + array('journalNotesMode' => 'shared')); A('WN-shared', $o['rows'][0]['LAST NOTE BY'] === 'pat' && $o['rows'][1]['LAST NOTE BY'] === 'lee', $o['rows']);
$r2 = $ROWS; foreach ($r2 as &$x) $x['LAST NOTE BY'] = 'data'; unset($x);
$o = out($both, $r2); A('WN-taken', $o['cols'] === array('LAST NOTE BY_2', 'LAST NOTE ON') && $o['rows'][0]['LAST NOTE BY'] === 'data' && $o['rows'][0]['LAST NOTE BY_2'] === 'pat', $o['cols']);
$o = out($both + array('journalToggles' => $T($W), 'journalNotesExport' => true), array($ROWS[0], $ROWS[0], $ROWS[1])); $k = array_keys($o['rows'][2]); A('WN-shared-key-order', array_keys($o['rows'][0]) === $k && array_slice($k, -3) === array('NOTES', 'LAST NOTE BY', 'LAST NOTE ON'), array_keys($o['rows'][0]));
$o = out($both, array($ROWS[0], $ROWS[0], $ROWS[1])); A('WN-shared-key', $o['rows'][0]['LAST NOTE BY'] === '' && $o['rows'][2]['LAST NOTE BY'] === 'lee', $o['rows']);
$o = out($both); $res = $o['jt']['resolver']; $map = journalExportInternalNameMap($res);
A('WN-page-names', ($map['__JOURNAL_BY____NOTES'] ?? '') === 'LAST NOTE BY' && ($map['__JOURNAL_ON____NOTES'] ?? '') === 'LAST NOTE ON', $map);
$g = journalExportToggleGroupBy('__JOURNAL_BY____notes', $res); A('WN-group', strtoupper((string)$g) === 'LAST NOTE BY', $g);
$rows = $o['rows']; $s = journalStripWhoCols($rows, $res); $s = is_array($s) ? $s : $rows; A('WN-not-compared', !isset($s[0]['LAST NOTE BY']) && !isset($s[0]['LAST NOTE ON']) && $s[0]['NAME'] === 'Ada', $s[0]);
$READFAIL = true; ob_start(); $o = out($both + array('journalToggles' => $T())); ob_end_clean(); $READFAIL = false; A('WN-read-failed', $o['cols'] === array('DONE', 'SEEN'), $o['cols']);
$t = $T(); $t[0]['label'] = 'Last note'; $t[0]['who'] = true; $o = out($both + array('journalToggles' => $t)); A('WN-twin', $o['cols'] === array('LAST NOTE', 'SEEN', 'LAST NOTE BY', 'LAST NOTE BY_2', 'LAST NOTE ON') && $o['rows'][0]['LAST NOTE BY'] === 'pat' && $o['rows'][1]['LAST NOTE BY_2'] === 'lee', $o['cols']);

// ---- ?json=1&describe: a grouping's words
require_once $D . '/penumbra_api.php';
$by = function ($g, $vo) { $r = penumbraApiDescribe('x', array('query' => 'SELECT 1 FROM DUAL', 'reportTitle' => 'T', 'groupBy' => $g, 'viewOptions' => $vo + array('journalRowNotes' => true)), array()); return $r['grouping']['by']; };
$g = $by('__JOURNAL_BY____notes,__JOURNAL_ON____notes:ym', array()); A('WA-describe', $g === array('Last note by', 'Last note on:ym'), $g);
if (function_exists('journalNotesColumns')) {   // (2026-12-28, ncols) a second Notes column's two, by its name; the first one's by its own
    $two = array('journalNotesLabel' => 'PI notes', 'journalNotesMore' => array(array('key' => 'n1a', 'label' => 'Feedback', 'who' => true, 'when' => true)));
    $g = $by('__JOURNAL_BY____notes__n1a,__JOURNAL_ON____notes__n1a:ym,__JOURNAL_BY____notes', $two); A('WA-describe-more', $g === array('Feedback last by', 'Feedback last on:ym', 'PI notes last by'), $g);
}
echo 'TOTAL pass=' . $PASS . ' fail=' . $FAIL . "\n"; exit($FAIL ? 1 : 0);
