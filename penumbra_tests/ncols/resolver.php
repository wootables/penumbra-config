<?php
// SEVERAL NOTES COLUMNS (ncols), the output side: journal_export.php of one build, with a stand-in database.
//   php resolver.php DIR same   every answer of the resolver and its readers for 400 random reports with ONE Notes column (or none),
//                               as JSON: run on the build before and the build after, the two must be the same text
//   php resolver.php DIR cols   what several columns must do (one line a check)
ini_set('display_errors', 'stderr');
$DIR = $argv[1]; $MODE = $argv[2];
$GLOBALS['DB'] = array('toggles' => array(), 'fields' => array(), 'notes' => array(), 'notecol' => true, 'fail' => '', 'q' => array());
function log_scheduler($m) { $GLOBALS['LOG'][] = $m; }
function journalKeySig($cols) { return implode('|', $cols); }   // no filing here
function queryViaOci8($sql, $binds = array()) {
    $db = $GLOBALS['DB']; $GLOBALS['DB']['q'][] = $sql;
    if (strpos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, "COLUMN_NAME = 'IS_PRIVATE'") !== false) return array(array('CNT' => '1'));
    if (strpos($sql, "COLUMN_NAME = 'NOTE_COL'") !== false) {
        if ($db['fail'] === 'check') throw new Exception('ORA-12170: connect timeout');
        return array(array('CNT' => $db['notecol'] ? '1' : '0'));
    }
    if (strpos($sql, 'FROM PENUMBRA_JOURNAL_TOGGLE') !== false) return strpos($sql, 'STATE = 2') !== false ? $db['fields'] : $db['toggles'];
    if (strpos($sql, 'FROM PENUMBRA_JOURNAL') !== false) {
        if ($db['fail'] === 'notes') throw new Exception('ORA-03113: end-of-file');
        if (strpos($sql, 'NOTE_COL') !== false && !$db['notecol']) throw new Exception('ORA-00904: "NOTE_COL": invalid identifier');
        $rows = $db['notes'];
        usort($rows, function ($a, $b) { return strcmp($a['CREATED_AT'], $b['CREATED_AT']) ?: ((int)$a['ID'] - (int)$b['ID']); });
        if (strpos($sql, 'NOTE_COL') === false) foreach ($rows as $i => $r) unset($rows[$i]['NOTE_COL']);
        return $rows;
    }
    throw new Exception('unexpected SQL: ' . $sql);
}
require $DIR . '/journal_export.php';

$S = "\xE2\x90\x9F";
$ROWS = array(
    array('ID' => 'P-1', 'TITLE' => 'Alpha', 'AMT' => '10'), array('ID' => 'P-2', 'TITLE' => 'Bravo', 'AMT' => '20'),
    array('ID' => 'P-3', 'TITLE' => 'Charlie', 'AMT' => '30'), array('ID' => 'P-3', 'TITLE' => 'Charlie again', 'AMT' => '31'), array('ID' => '', 'TITLE' => 'none', 'AMT' => '1'),
);
function note($id, $rk, $text, $by, $at, $parent = null, $col = null, $priv = 0, $file = null) {
    return array('ID' => (string)$id, 'ROW_KEY' => $rk, 'NOTE_TEXT' => $text, 'CREATED_BY' => $by, 'AUTHOR_NAME' => ucfirst($by), 'PARENT_ID' => $parent === null ? null : (string)$parent,
        'ATTACH_NAME' => $file, 'IS_PRIVATE' => (string)$priv, 'NOTE_COL' => $col, 'CREATED_AT' => $at);
}

if ($MODE === 'same') {
    mt_srand(20261228);
    $pick = function ($a) { return $a[mt_rand(0, count($a) - 1)]; };
    $yes = function ($p) { return mt_rand(1, 100) <= $p; };
    $names = array('Done', 'Status', 'Notes', 'Due', 'Révisé', 'Last note by', 'notes', 'PI feedback', 'Next step', 'AMT', 'Réponse');
    for ($i = 0; $i < 400; $i++) {
        $vo = array('journalEnabled' => $yes(96), 'journalKeyColumns' => $yes(95) ? array($pick(array('ID', 'id', 'TITLE'))) : array(), 'journalRowNotes' => $yes(85));
        if ($yes(50)) $vo['journalNotesExport'] = $yes(80);
        if ($yes(50)) $vo['journalNotesWho'] = $yes(80);
        if ($yes(50)) $vo['journalNotesWhen'] = $yes(80);
        if ($yes(40)) $vo['journalNotesMode'] = $pick(array('shared', 'thread', '', 'x'));
        if ($yes(60)) {
            $vo['journalToggles'] = array();
            for ($t = mt_rand(1, 3); $t > 0; $t--) $vo['journalToggles'][] = array('key' => 't' . $t, 'label' => $pick($names), 'who' => $yes(40), 'when' => $yes(40), 'oldLabels' => $yes(40) ? array($pick($names), $pick($names)) : array());
        }
        if ($yes(50)) $vo['journalFields'] = array(array('type' => $pick(array('pick', 'date', 'text')), 'key' => 'f1', 'label' => $pick($names), 'who' => $yes(40), 'when' => $yes(40), 'options' => array(array('id' => 'o1', 'label' => 'Open')), 'oldLabels' => $yes(40) ? array($pick($names)) : array()));
        $rows = $ROWS;
        if ($yes(15)) foreach ($rows as $k => $r) $rows[$k]['NOTES'] = 'data ' . $k;
        if ($yes(8)) foreach ($rows as $k => $r) $rows[$k]['LAST NOTE BY'] = 'data';
        $GLOBALS['DB']['notecol'] = $yes(50);
        $GLOBALS['DB']['fail'] = $yes(6) ? 'notes' : '';
        $GLOBALS['DB']['toggles'] = array(array('TOGGLE_KEY' => 't1', 'ROW_KEY' => 'P-1', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-01'));
        $GLOBALS['DB']['fields'] = array(array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => 'o1', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-02'));
        $ns = array();
        for ($n = mt_rand(0, 7), $id = 10; $n > 0; $n--) {
            $id++;
            $par = ($ns && $yes(35)) ? $ns[mt_rand(0, count($ns) - 1)] : null;
            if ($par && $par['PARENT_ID']) $par = null;
            $ns[] = note($id, $par ? $par['ROW_KEY'] : $pick(array('P-1', 'P-2', 'P-3', 'Alpha', "\xE2\x90\x82OLD\xE2\x90\x83P-2")), $pick(array('budget <b>', "two\nlines", '', '@@HTML x', 'é ok')), $pick(array('pat', 'lee')), '2026-12-0' . mt_rand(1, 9) . ' 08:0' . mt_rand(0, 9) . ':00',
                $par ? $par['ID'] : null, null, $yes(10) ? 1 : 0, $yes(20) ? 'scan.pdf' : null);
        }
        $GLOBALS['DB']['notes'] = $ns;
        $GLOBALS['LOG'] = array();
        $st = array('viewOptions' => $vo);
        $got = array('i' => $i);
        $copy = $rows;
        $res = journalExportToggleColumns('x', $st, $copy);
        $got['cols'] = $res; $got['rows'] = $copy; $got['log'] = $GLOBALS['LOG'];
        $got['unread'] = journalUnreadCols(); $got['gone'] = journalGoneCols();
        $r = $res['resolver'];
        $got['res'] = $r;
        if ($r) {
            foreach (array($rows[0], $rows[2], $rows[4]) as $row) { $got['search'][] = journalExportNotesSearchValues($r, $row); $got['vals'][] = journalExportToggleRowValues($r, $row); $got['bare'][] = journalExportToggleRowValues($r, $row, false); }
            $got['int'] = journalExportInternalNameMap($r);
            $got['alias'] = journalExportAliasMapFor($r, array_keys($rows[0]));
            $got['alias2'] = journalExportAliasMapFor($r, array_keys($copy[0]), true);
            foreach (array('ID,Notes', 'Notes', 'Last note by', '__JOURNAL_NOTES', '__JOURNAL_BY____notes', 'Done') as $g) $got['grp'][$g] = journalExportToggleGroupBy($g, $r);
        }
        $got['strip'] = journalStripWhoCols($copy, $r);
        $got['who'] = journalNotesWhoNames($vo);
        echo json_encode($got, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR), "\n";
    }
    exit;
}

// ---------------------------------------------------------------------------------------------------------------
$bad = 0;
$A = function ($name, $ok, $say = '') use (&$bad) { if (!$ok) $bad++; echo ($ok ? 'ok   ' : 'FAIL '), $name, $ok ? '' : '   ' . (is_string($say) ? $say : json_encode($say, JSON_UNESCAPED_UNICODE)), "\n"; };
$more = function ($k, $l, $x = array()) { return array_merge(array('key' => $k, 'label' => $l, 'mode' => 'thread', 'export' => false, 'who' => false, 'when' => false), $x); };
$vo = function ($x = array()) { return array('viewOptions' => array_merge(array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalRowNotes' => true), $x)); };
$N = array(
    note(11, 'P-1', 'first col', 'pat', '2026-12-01 08:00:00'), note(12, 'P-1', 'answer', 'lee', '2026-12-05 08:00:00', 11),
    note(13, 'P-1', 'budget cut', 'kim', '2026-12-03 08:00:00', null, 'nabc'), note(14, 'P-1', 'older shared', 'kim', '2026-12-01 08:00:00', null, 'nshr'),
    note(15, 'P-1', 'newest <shared>', 'zed', '2026-12-04 08:00:00', null, 'nshr'), note(16, 'P-2', 'of a removed column', 'pat', '2026-12-04 08:00:00', null, 'ngone'),
    note(17, 'P-2', 'secret', 'pat', '2026-12-04 08:00:00', null, 'nabc', 1), note(18, 'P-2', 'reply that lost its column', 'lee', '2026-12-06 08:00:00', 19), note(19, 'P-2', 'root in abc', 'pat', '2026-12-04 09:00:00', null, 'nabc'),
);
$GLOBALS['DB']['notes'] = $N;
$run = function ($st, $rows = null) use ($ROWS) { $c = $rows === null ? $ROWS : $rows; $r = journalExportToggleColumns('x', $st, $c); return array($r, $c); };
$two = $vo(array('journalNotesExport' => true, 'journalNotesWho' => true, 'journalNotesMore' => array($more('nabc', 'PI feedback', array('export' => true, 'who' => true, 'when' => true)), $more('nshr', 'Summary', array('mode' => 'shared')))));
list($r, $c) = $run($two);
$A('three columns: names in order', $r['whoNames'] === array('NOTES', 'LAST NOTE BY', 'PI FEEDBACK', 'PI FEEDBACK LAST BY', 'PI FEEDBACK LAST ON'), $r['whoNames']);
$A('first column holds only its own notes', strpos($c[0]['NOTES'], 'first col') !== false && strpos($c[0]['NOTES'], 'answer') !== false && strpos($c[0]['NOTES'], 'budget') === false, $c[0]['NOTES']);
$A('second column holds only its own', strpos($c[0]['PI FEEDBACK'], 'budget cut') !== false && strpos($c[0]['PI FEEDBACK'], 'first') === false, $c[0]['PI FEEDBACK']);
$A('a column that is not sent out is not in the rows', !array_key_exists('SUMMARY', $c[0]) && strpos(json_encode($c), 'newest') === false, array_keys($c[0]));
$A('a removed column\'s note is nowhere', strpos(json_encode(array($r, $c)), 'of a removed column') === false);
$A('a private note is nowhere', strpos(json_encode(array($r, $c)), 'secret') === false);
$A('a reply follows its thread', strpos($c[1]['PI FEEDBACK'], 'reply that lost') !== false && strpos($c[1]['NOTES'], 'reply that lost') === false, $c[1]);
$A('who and when of each column', $c[0]['LAST NOTE BY'] === 'lee' && $c[0]['PI FEEDBACK LAST BY'] === 'kim' && $c[0]['PI FEEDBACK LAST ON'] === '2026-12-03' && $c[1]['PI FEEDBACK LAST BY'] === 'lee' && $c[1]['LAST NOTE BY'] === '', $c[0]);
$A('order in a row', array_slice(array_keys($c[0]), 3) === array('NOTES', 'LAST NOTE BY', 'PI FEEDBACK', 'PI FEEDBACK LAST BY', 'PI FEEDBACK LAST ON'), array_keys($c[0]));
$A('a shared key reads blank in every column', $c[2]['NOTES'] === '' && $c[2]['PI FEEDBACK'] === '' && $c[2]['PI FEEDBACK LAST BY'] === '' && array_keys($c[2]) === array_keys($c[0]), $c[2]);
$R = $r['resolver'];
$s = journalExportNotesSearchValues($R, $ROWS[0]);
$A('search: each column\'s text and count', $s['NOTES'] !== '' && $s['__PNB_NOTES_N__'] === '2' && $s['__PNB_NOTES_N__NABC'] === '1' && $s['SUMMARY'] === 'newest <shared>' && $s['__PNB_NOTES_N__NSHR'] === '2', $s);
$A('page names', journalExportInternalNameMap($R) == array('__JOURNAL_NOTES' => 'NOTES', '__JOURNAL_NOTES__NABC' => 'PI FEEDBACK', '__JOURNAL_BY____NOTES' => 'LAST NOTE BY', '__JOURNAL_BY____NOTES__NABC' => 'PI FEEDBACK LAST BY', '__JOURNAL_ON____NOTES__NABC' => 'PI FEEDBACK LAST ON'), journalExportInternalNameMap($R));
$al = journalExportAliasMapFor($R, array_keys($ROWS[0]));
$A('a filter by a page name reads the column, sent out or not', isset($al['__JOURNAL_NOTES__NSHR']) && $al['__JOURNAL_NOTES__NSHR'] === 'SUMMARY' && $al['__JOURNAL_NOTES'] === 'NOTES', $al);
$o = journalResolverNotesOutOnly($R);
$A('not signed in: only what is sent out can be searched', array_keys(journalExportNotesSearchValues($o, $ROWS[0])) === array('NOTES', '__PNB_NOTES_N__', 'PI FEEDBACK', '__PNB_NOTES_N__NABC'), journalExportNotesSearchValues($o, $ROWS[0]));
list($r1) = $run($vo(array('journalNotesMore' => array($more('nabc', 'PI feedback', array('export' => true))))));
$o = journalResolverNotesOutOnly($r1['resolver']);
$A('...with the first not sent out', $o['notesSearch'] === 'PI FEEDBACK' && array_keys(journalExportNotesSearchValues($o, $ROWS[0])) === array('PI FEEDBACK', '__PNB_NOTES_N__NABC'), $o['notesSearch']);
list($r1) = $run($vo());
$o = journalResolverNotesOutOnly($r1['resolver']);
$A('...and with none', $o['notesSearch'] === null && journalExportNotesSearchValues($o, $ROWS[0]) === array(), $o['notesSearch']);
// the first column renamed / removed
list($r, $c) = $run($vo(array('journalNotesExport' => true, 'journalNotesLabel' => 'PI notes', 'journalNotesOld' => array('Notes'), 'journalNotesWho' => true, 'journalToggles' => array(array('key' => 't1', 'label' => 'Done', 'oldLabels' => array('Notes', 'Checked'))))));
$A('renamed first: names', $r['whoNames'] === array('PI NOTES', 'PI NOTES LAST BY'), $r['whoNames']);
$al = $r['resolver']['aliasMap'];
$A('...its old names read it, before a toggle\'s old name', $al['NOTES'] === 'PI NOTES' && $al['LAST NOTE BY'] === 'PI NOTES LAST BY' && $al['CHECKED'] === 'DONE', $al);
list($r, $c) = $run($vo(array('journalNotesFirstOff' => true, 'journalNotesExport' => true, 'journalNotesMore' => array($more('nabc', 'Notes', array('export' => true, 'when' => true))))));
$A('first removed, another called Notes', $r['whoNames'] === array('NOTES', 'LAST NOTE ON') && strpos($c[0]['NOTES'], 'budget cut') !== false && strpos($c[0]['NOTES'], 'first col') === false, $c[0]);
$A('...its search', journalExportNotesSearchValues($r['resolver'], $ROWS[0])['__PNB_NOTES_N__NABC'] === '1' && !isset(journalExportNotesSearchValues($r['resolver'], $ROWS[0])['__PNB_NOTES_N__']));
list($r, $c) = $run($vo(array('journalNotesFirstOff' => true, 'journalNotesExport' => true)));
$A('first off and no other: the first is there', $r['whoNames'] === array('NOTES'), $r['whoNames']);
// a data column of the name
$d = $ROWS; foreach ($d as $k => $x) { $d[$k]['NOTES'] = 'data'; $d[$k]['PI FEEDBACK'] = 'data2'; }
list($r, $c) = $run($two, $d);
$A('a data column keeps its name', $c[0]['NOTES'] === 'data' && $c[0]['PI FEEDBACK'] === 'data2' && isset($c[0]['NOTES_2'], $c[0]['PI FEEDBACK_2']) && !isset($r['resolver']['aliasMap']['NOTES']), array_keys($c[0]));
// readings that fail
$GLOBALS['DB']['fail'] = 'notes';
list($r, $c) = $run($two);
$u = journalUnreadCols();
$A('a failed read: every column unread, none empty', $r['resolver'] === null && isset($u['NOTES'], $u['PI FEEDBACK'], $u['SUMMARY'], $u['PI FEEDBACK LAST ON'], $u['LAST NOTE BY']), $u);
$GLOBALS['DB']['fail'] = '';
// strip
list($r, $c) = $run($two);
$c = journalStripWhoCols($c, $r['resolver']);
$A('a comparison sees no Notes column', array_keys($c[0]) === array('ID', 'TITLE', 'AMT'), array_keys($c[0]));
// settings
$cs = journalNotesColumns(array('journalRowNotes' => true, 'journalNotesMore' => array($more('nabc', '  A  '), $more('nabc', 'twice'), $more('bad key', 'x'), $more("nab\n", 'x'), $more('N1', 'x'), $more('n1', ''), $more('n2', str_repeat('é', 90)), $more('n3', 'five'), 'x', array('label' => 'no key'))));
$A('cleaning: keys, doubles, names, at most four', array_map(function ($x) { return $x['key'] . ':' . mb_strlen($x['label'], 'UTF-8'); }, $cs) === array(':5', 'nabc:1', 'n1:5', 'n2:60'), $cs);
$all = journalNotesColumns(array('journalRowNotes' => true, 'journalNotesMore' => array($more('nabc', 'A', array('off' => true)), $more('n1', 'B'), $more('n2', 'C'), $more('n3', 'D'), $more('n4', 'E'))), true);
$A('...with the removed ones named', count($all) === 6 && $all[1]['off'] && $all[1]['label'] === 'A' && !$all[4]['off'] && $all[5]['off'], $all);
$A('row notes off: none, or all as removed', journalNotesColumns(array('journalNotesMore' => array($more('nabc', 'A')))) === array() && count(array_filter(journalNotesColumns(array('journalNotesMore' => array($more('nabc', 'A'))), true), function ($x) { return $x['off']; })) === 2);
$A('settings that are no list', count(journalNotesColumns(array('journalRowNotes' => true, 'journalNotesMore' => 'x', 'journalNotesLabel' => array(), 'journalNotesOld' => 7))) === 1 && journalNotesColumns(null) === array());
// the note key
$sep = "\xE2\x90\x85";
$A('note key: there and back', journalNoteKeySplit(journalNoteKey('P-1' . $S . 'x', 'nabc')) === array('P-1' . $S . 'x', 'nabc') && journalNoteKeySplit('P-1') === array('P-1', '') && journalNoteKey('P-1', '') === 'P-1');
$A('...a mark in the row\'s own text', journalNoteKeySplit('a' . $sep . 'b') === array('a' . $sep . 'b', '') && journalNoteKeySplit('a' . $sep . 'nxyz' . $sep . 'nabc') === array('a' . $sep . 'nxyz', 'nabc') && journalNoteKeySplit('a' . $sep . "nabc\n") === array('a' . $sep . "nabc\n", ''));
// before the ALTER
$GLOBALS['DB']['fail'] = '';
echo ($bad ? "RESULT: RED $bad\n" : "RESULT: GREEN\n");
