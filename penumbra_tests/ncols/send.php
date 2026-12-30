<?php
// Searches, scheduled outputs and snippets on a report with several Notes columns, on the real runner (ntsweep's bench).
//   server.py starts it: php -d extension=zip send.php <mirror (ntsweep/mkmir.py)> <the app> [cols | one]
// cols: the checks. one: what a battery of conditions and outputs gives on a report with the ONE column every report had, as text: compare old and new.
$MODE = isset($argv[3]) ? $argv[3] : 'cols';
require dirname(__DIR__) . '/ntsweep/boot_sched.php';
$S = "\xE2\x90\x85";
$rows = array();
foreach (array(array('A-1', 'Alpha', '100', 'Math'), array('A-2', 'Bravo', '200', 'Math'), array('A-3', 'Charlie', '300', 'Physics'), array('A-4', 'Delta', '400', 'Physics'), array('A-5', 'Echo', '500', 'Math')) as $r) $rows[] = array('ID' => $r[0], 'TITLE' => $r[1], 'AMT' => $r[2], 'DEPT' => $r[3]);
$n = 0;
$note = function ($rk, $text, $col = null, $by = 'jdoe', $on = '2026-12-20 09:00:00', $parent = null) use (&$n) {
    $n++; $x = array('ID' => $n, 'ROW_KEY' => $rk, 'NOTE_TEXT' => $text, 'CREATED_BY' => $by, 'AUTHOR_NAME' => ucfirst($by), 'CREATED_AT' => $on, 'PARENT_ID' => $parent, 'ATTACH_NAME' => null);
    if ($GLOBALS['HAS_COL']) $x['NOTE_COL'] = $col;
    return $x;
};
/** t_run, with the runner's own line for the Notes columns (the bench's hands on the first one's name alone) */
function n_run($rows, $state) {
    $r = t_run($rows, $state);
    if (function_exists('journalResolverNotesNames')) penumbra_sched_notes_col($r['journalToggleResolver'] ? journalResolverNotesNames($r['journalToggleResolver']) : '');
    return $r;
}
$ids = function ($out) { return implode(',', array_map(function ($r) { return substr($r['ID'], 2); }, array_values((array)$out))); };

if ($MODE === 'one') {
    $GLOBALS['HAS_COL'] = false;
    $GLOBALS['DB']['notes'] = array($note('A-1', 'The budget is agreed'), $note('A-1', 'yes, agreed', null, 'asmith', '2026-12-21 10:00:00', 1), $note('A-2', 'Budget & <b>plan</b>'), $note('A-4', '12'), $note('A-4', "two\nlines", null, 'bo', '2026-12-22 08:00:00'));
    $conds = array('budget', '!= budget', 'Notes = budget', 'Notes != budget', 'Notes > 0', 'Notes = 2', 'Notes >= 2', 'Notes = empty', 'Notes != empty', 'Notes = /agr.ed/', 'Notes contains plan', '{Notes} = agreed', 'Notes = "two lines"', 'Notes = 12',
        'Notes = budget AND AMT > 100', '(Notes = budget OR AMT > 400)', 'plan', '12', 'Last note by = bo', 'Last note on > 12/21/2026', 'Notes < 1', 'Notes <> agreed', 'Done = yes', 'jdoe', 'Notes 2 = budget', 'Notes 2 > 0');
    $o = array();
    foreach (array('shared', 'disc') as $mode) foreach (array(true, false) as $out) foreach (array(true, false) as $who) {
        $vo = array('journalRowNotes' => true, 'journalNotesMode' => $mode === 'shared' ? 'shared' : 'discussion', 'journalNotesExport' => $out, 'journalNotesWho' => $who, 'journalNotesWhen' => $who,
            'journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'formatRules' => array());
        $r = n_run($rows, t_state(array(), $vo));
        $res = $r['journalToggleResolver'];
        $k = "$mode " . (int)$out . (int)$who;
        foreach ($conds as $c) {
            $o["$k search $c"] = $ids(php_apply_search_filter($rows, 'standard', $c, null, $res));
            $o["$k count $c"] = _snippet_dispatch('count', array($c), $rows, array_keys($rows[0]), 'standard');
            $o["$k sum $c"] = _snippet_dispatch('sum', array('AMT', $c), $rows, array_keys($rows[0]), 'standard');
            $o["$k skip $c"] = json_encode(evaluate_custom_condition("count($c) > 1", $rows, array_keys($rows[0]), 'standard'));
            $o["$k rule $c"] = json_encode(penumbra_hl_journal_rules(array(array('targetColumn' => 'TITLE', 'condition' => $c), array('targetColumn' => '__JOURNAL_NOTES', 'condition' => 'AMT > 100')), $r['data']));
        }
        $o["$k cols"] = implode('|', array_keys($r['data'][0]));
        $o["$k table"] = implode("\n", t_rows(t_email($r)));
        $o["$k breaks"] = substr_count(t_email($r), '<br>');
        $h = n_run($rows, t_state(array(), $vo, array('columnOrder' => array('0', '__JOURNAL_NOTES', '1', '2', '3', '__JOURNAL_BY____notes'), 'visibleColumns' => array('0', '__JOURNAL_NOTES', '1', '2'))));
        $o["$k placed"] = implode('|', array_keys($h['data'][0]));
        $o["$k xlsx"] = json_encode(t_xlsx(generate_xlsx_string($r, 'theme-default')));
        $pv = pivot_process_data($rows, array('DEPT'), array(), 'AMT', null, array('0' => 'Notes > 0', '1' => 'Notes = budget'), array('sum', 'sum'));
        $o["$k pivot"] = json_encode($pv);
        $g = _cf_apply_group_summary_filter(array('journalToggleResolver' => $res, 'journalToggleCols' => $r['journalToggleCols'], 'data' => array()), $rows, 'Notes = budget and Sum of AMT > 100', 'DEPT', array('col' => 'AMT', 'type' => 'sum'), 'Sum of AMT');
        $o["$k band"] = json_encode(isset($g['rawData']) ? $ids($g['rawData']) : $g);
    }
    // the notes could not be read / the journal is off / no key
    foreach (array('off' => array('journalEnabled' => false), 'nokey' => array('journalKeyColumns' => array()), 'norow' => array('journalRowNotes' => false)) as $k => $x) {
        $r = n_run($rows, t_state(array(), $x + array('journalRowNotes' => true, 'journalNotesExport' => true, 'journalToggles' => array(array('key' => 'done', 'label' => 'Done')))));
        foreach ($conds as $c) { $o["$k count $c"] = _snippet_dispatch('count', array($c), $rows, array_keys($rows[0]), 'standard'); $o["$k skip $c"] = json_encode(evaluate_custom_condition("count($c) > 1", $rows, array_keys($rows[0]), 'standard')); $o["$k search $c"] = $ids(php_apply_search_filter($rows, 'standard', $c, null, $r['journalToggleResolver'])); }
    }
    foreach ($o as $k => $v) echo $k, ' => ', $v, "\n";
    exit(0);
}

// ---- several -------------------------------------------------------------------------------------------------------
$GLOBALS['HAS_COL'] = true; $GLOBALS['Q'] = array();
// first: Notes, Discussion, sent out. nfb1: PI feedback (was Feedback), Shared note, sent out. nin1: Internal, Discussion, stays on the page, with who / when. nac1: accents.
$MORE = array(array('key' => 'nfb1', 'label' => 'PI feedback', 'mode' => 'shared', 'export' => true, 'oldLabels' => array('Feedback')),
    array('key' => 'nin1', 'label' => 'Internal', 'mode' => 'discussion', 'who' => true, 'when' => true),
    array('key' => 'nac1', 'label' => "Observa\u{e7}\u{e3}o", 'mode' => 'discussion', 'export' => true, 'who' => true));
$VO = array('journalRowNotes' => true, 'journalNotesExport' => true, 'journalNotesWho' => true, 'journalNotesMore' => $MORE);
$GLOBALS['DB']['notes'] = array($note('A-1', 'The budget is agreed'), $note('A-1', 'yes, agreed', null, 'asmith', '2026-12-21 10:00:00', 1), $note('A-4', 'old plan'),
    $note('A-1', "Ship it\nby May", 'nfb1'), $note('A-2', 'Budget looks low', 'nfb1', 'pi1'),
    $note('A-3', 'secret budget word', 'nin1', 'bo', '2026-12-22 08:00:00'), $note('A-3', 'second', 'nin1', 'cy', '2026-12-23 08:00:00'), $note('A-5', 'one', 'nin1', 'bo'),
    $note('A-5', "caf\u{e9} talk", 'nac1'), $note('A-2', 'in a column that is gone', 'nzz9'));
$r = n_run($rows, t_state(array(), $VO)); $res = $r['journalToggleResolver'];
$q = function ($c, $rr = null) use ($rows, &$res, $ids) { return $ids(php_apply_search_filter($rows, 'standard', $c, null, $rr === null ? $res : $rr)); };
$eq = function ($id, $got, $want) { chk($id, $got === $want, 'got ' . json_encode($got, JSON_UNESCAPED_UNICODE) . ', want ' . json_encode($want, JSON_UNESCAPED_UNICODE)); };
// ---- the search
$eq('S-first', $q('Notes = budget'), '1');
$eq('S-second', $q('PI feedback = budget'), '2');
$eq('S-third', $q('Internal = budget'), '3');
$eq('S-braces', $q('{PI feedback} = budget'), '2');
$eq('S-old-name', $q('Feedback = budget'), '2');
$eq('S-old-name-count', $q('Feedback > 0'), '1,2');
$eq('S-any', $q('budget'), '1,2,3');
$eq('S-any-quoted', $q('"secret budget"'), '3');
$eq('S-none', $q('!= budget'), '4,5');
$eq('S-regex-any', $q('/ship it/i'), '1');
$eq('S-gone', $q('"column that is gone"'), '');
$eq('S-count-1', $q('Notes > 0'), '1,4');
$eq('S-count-1b', $q('Notes = 2'), '1');
$eq('S-count-2', $q('PI feedback > 0'), '1,2');
$eq('S-count-3', $q('Internal > 1'), '3');
$eq('S-count-3b', $q('Internal = 1'), '5');
$eq('S-empty', $q('Internal = empty'), '1,2,4');
$eq('S-empty-1', $q('Notes = empty'), '2,3,5');
$eq('S-not-empty', $q('PI feedback != empty'), '1,2');
$eq('S-not', $q('PI feedback != budget'), '1,3,4,5');
$eq('S-regex', $q('PI feedback = /^ship/i'), '1');
$eq('S-and', $q('Notes > 0 AND PI feedback > 0'), '1');
$eq('S-or', $q('(Notes = agreed OR Internal = second)'), '1,3');
$eq('S-internal-name', $q('{__JOURNAL_NOTES__nin1} > 1'), '3');
$eq('S-internal-first', $q('{__JOURNAL_NOTES} > 1'), '1');
// ...the texts the right-click menu writes (jfilter), of each column
$one = n_run($rows, t_state(array(), array('journalRowNotes' => true)))['journalToggleResolver'];   // one Notes column, called Notes: its internal name too
$eq('S-menu-one', $q('{__JOURNAL_NOTES} != empty', $one) . '|' . $q('{__JOURNAL_NOTES} = empty', $one) . '|' . $q('Notes != empty and AMT > 100', $one), '1,4|2,3,5|4');
$g1 = _cf_apply_group_summary_filter(array('journalToggleResolver' => $one, 'journalToggleCols' => array(), 'data' => array()), $rows, '{__JOURNAL_NOTES} != empty and Sum of AMT > 100', 'DEPT', array('col' => 'AMT', 'type' => 'sum'), 'Sum of AMT', 'Sum of AMT');
$eq('S-menu-one-band', $ids($g1['rawData']), '1,4');
$eq('S-menu-with', $q('{__JOURNAL_NOTES} != empty') . '|' . $q('{__JOURNAL_NOTES__nfb1} != empty') . '|' . $q('{__JOURNAL_NOTES__nin1} != empty') . '|' . $q('{__JOURNAL_NOTES__nac1} != empty'), '1,4|1,2|3,5|5');
$eq('S-menu-without', $q('{__JOURNAL_NOTES} = empty') . '|' . $q('{__JOURNAL_NOTES__nfb1} = empty') . '|' . $q('{__JOURNAL_NOTES__nin1} = empty'), '2,3,5|3,4,5|1,2,4');
$eq('S-menu-two', $q('{PI feedback} != empty and Internal = empty and Notes = empty') . '|' . $q('(ID = A-4 or {__JOURNAL_NOTES__nin1} != empty)'), '2|3,4,5');
$eq('S-menu-who', $q('{Internal last by} = /^(?:cy)$/') . '|' . $q('{Internal last on} >= 2026-12-23') . '|' . $q('{Internal last by} != /^(?:cy)$/'), '3|3|1,2,4,5');
$own = array(); foreach ($rows as $i => $x) $own[] = $x + array('PI FEEDBACK' => $i === 3 ? 'x' : '');   // the data has a column of the second one's name
$ro = n_run($own, t_state(array(), $VO)); $qo = function ($c) use ($own, $ro, $ids) { return $ids(php_apply_search_filter($own, 'standard', $c, null, $ro['journalToggleResolver'])); };
$eq('S-menu-same-name', $qo('{__JOURNAL_NOTES__nfb1} != empty') . '|' . $qo('{PI FEEDBACK} != empty') . '|' . $qo('{__JOURNAL_NOTES} != empty'), '1,2|4|1,4');
$off = n_run($rows, t_state(array(), array('journalNotesFirstOff' => true) + $VO)); $qf = function ($c) use ($rows, $off, $ids) { return $ids(php_apply_search_filter($rows, 'standard', $c, null, $off['journalToggleResolver'])); };
$eq('S-menu-first-off', $qf('{__JOURNAL_NOTES__nfb1} != empty') . '|' . $qf('{PI feedback} != empty') . '|' . $qf('{__JOURNAL_NOTES} != empty') . '|' . $qf('budget'), '1,2|1,2||2,3');   // the first one off: its name is no other's
$gs = _cf_apply_group_summary_filter(array('journalToggleResolver' => $res, 'journalToggleCols' => $r['journalToggleCols'], 'data' => array()), $rows, '{__JOURNAL_NOTES__nin1} != empty and Sum of AMT > 100', 'DEPT', array('col' => 'AMT', 'type' => 'sum'), 'Sum of AMT', 'Sum of AMT');
$eq('S-menu-band', isset($gs['rawData']) ? $ids($gs['rawData']) : json_encode($gs), '3,5');
$eq('S-accent', $q("Observa\u{e7}\u{e3}o = talk"), '5');
$eq('S-accent-upper', $q("OBSERVA\u{c7}\u{c3}O > 0"), '5');
$eq('S-accent-lower', $q("observa\u{e7}\u{e3}o > 0"), '5');
$eq('S-who', $q('Internal last by = cy'), '3');
$eq('S-who-1', $q('Last note by = asmith'), '1');
$eq('S-when', $q('Internal last on >= 12/22/2026'), '3');
$eq('S-who-bare', $q('pi1'), '');
$g = php_apply_search_filter(array('Math' => array('rows' => array($rows[0], $rows[1], $rows[4])), 'Physics' => array('rows' => array($rows[2], $rows[3]))), 'grouped', 'Internal > 0', null, $res);
$eq('S-grouped', implode('/', array_map(function ($x) use ($ids) { return $ids($x['rows']); }, $g)), '5/3');
$eq('S-cleared', _search_notes_col(), null);
// only a renamed Notes column on the report: its old name still finds it (no toggle, no list, no who)
$GLOBALS['DB']['notes'] = array($note('A-2', 'Budget looks low'));
$r1 = n_run($rows, t_state(array(), array('journalRowNotes' => true, 'journalNotesExport' => true, 'journalNotesLabel' => 'Comments', 'journalNotesOld' => array('Notes'))));
$eq('S-renamed', $q('Comments = budget', $r1['journalToggleResolver']) . '|' . $q('Notes = budget', $r1['journalToggleResolver']) . '|' . $q('Notes > 0', $r1['journalToggleResolver']), '2|2|2');
$eq('R-renamed-heading', implode('|', array_keys($r1['data'][0])), 'ID|TITLE|AMT|DEPT|COMMENTS');
$ck = array_keys($rows[0]);
$cnt = function ($c) use ($rows, $ck) { return _snippet_dispatch('count', array($c), $rows, $ck, 'standard'); };
$eq('C-renamed', $cnt('Notes > 0') . '|' . $cnt('Comments = budget') . '|' . $cnt('Notes = empty'), '1|1|4');
// ---- snippets, skip conditions
$GLOBALS['DB']['notes'] = array($note('A-1', 'The budget is agreed'), $note('A-1', 'yes, agreed', null, 'asmith', '2026-12-21 10:00:00', 1), $note('A-4', 'old plan'),
    $note('A-1', "Ship it\nby May", 'nfb1'), $note('A-2', 'Budget looks low', 'nfb1', 'pi1'),
    $note('A-3', 'secret budget word', 'nin1', 'bo', '2026-12-22 08:00:00'), $note('A-3', 'second', 'nin1', 'cy', '2026-12-23 08:00:00'), $note('A-5', 'one', 'nin1', 'bo'),
    $note('A-5', "caf\u{e9} talk", 'nac1'), $note('A-2', 'in a column that is gone', 'nzz9'));
$r = n_run($rows, t_state(array(), $VO)); $res = $r['journalToggleResolver'];
$eq('C-count', $cnt('Notes > 0') . '|' . $cnt('PI feedback > 0') . '|' . $cnt('Internal > 0') . '|' . $cnt('Internal > 1') . '|' . $cnt('Internal = empty') . '|' . $cnt('PI feedback != empty'), '2|2|2|1|3|2');
$eq('C-text', $cnt('Notes = budget') . '|' . $cnt('PI feedback = budget') . '|' . $cnt('Internal = budget') . '|' . $cnt('PI feedback != budget') . '|' . $cnt('Feedback = budget') . '|' . $cnt('PI feedback = /^ship/i'), '1|1|1|4|1|1');
$eq('C-any', $cnt('budget') . '|' . $cnt('!= budget') . '|' . $cnt('gone'), '3|2|0');
$eq('C-accent', $cnt("Observa\u{e7}\u{e3}o > 0") . '|' . $cnt("OBSERVA\u{c7}\u{c3}O = talk"), '1|1');
$eq('C-sum', _snippet_dispatch('sum', array('AMT', 'PI feedback > 0'), $rows, $ck, 'standard') . '|' . _snippet_dispatch('sum', array('AMT', 'Internal > 0 AND AMT > 300'), $rows, $ck, 'standard'), '300|500');
$sk = function ($e) use ($rows, $ck) { return json_encode(evaluate_custom_condition($e, $rows, $ck, 'standard')); };
$eq('K-count', $sk('count(PI feedback > 0) = 2') . $sk('count(Internal > 1) = 1') . $sk('count(Notes > 0) = 2') . $sk('count(Internal = empty) = 3') . $sk('count(PI feedback = budget) = 1') . $sk('count(PI feedback = budget) = 2'), 'truetruetruetruetruefalse');
$eq('K-names', $sk("count({PI feedback} contains 'low') = 1") . $sk('count(Internal last by = cy) = 1'), 'truetrue');
// ---- a run that has not read them says so
foreach (array('off' => array('journalEnabled' => false), 'nokey' => array('journalKeyColumns' => array())) as $k => $x) {
    n_run($rows, t_state(array(), $x + $VO));
    $eq("N-$k", $cnt('Notes > 0') . '|' . $cnt('PI feedback > 0') . '|' . $cnt('Feedback = budget') . '|' . $cnt('Internal = empty') . '|' . $cnt('AMT > 100'), 'NaN|NaN|NaN|NaN|4');
    $eq("N-$k-skip", $sk('count(PI feedback > 0) = 0'), 'null');
}
$r = n_run($rows, t_state(array(), $VO)); $res = $r['journalToggleResolver'];
// ---- highlight rules in an e-mail
$rl = function ($c, $t = 'TITLE') use (&$r) { return count(penumbra_hl_journal_rules(array(array('targetColumn' => $t, 'condition' => $c)), $r['data'])); };
$eq('H-cond', $rl('Notes > 0') . $rl('PI feedback > 0') . $rl('Internal > 1') . $rl('Feedback = budget') . $rl('AMT > 1'), '00001');
$tg = function ($t) use (&$r) { $x = penumbra_hl_journal_rules(array(array('targetColumn' => $t, 'condition' => 'AMT > 1')), $r['data']); return $x ? $x[0]['targetColumn'] : '-'; };
$eq('H-target', $tg('__JOURNAL_NOTES') . '|' . $tg('__JOURNAL_NOTES__NFB1') . '|' . $tg('__JOURNAL_NOTES__nfb1') . '|' . $tg('__JOURNAL_NOTES__nin1') . '|' . $tg('__JOURNAL_NOTES__nzz9') . '|' . $tg('__JOURNAL_BY____notes__nin1'), 'NOTES|PI FEEDBACK|PI FEEDBACK|-|-|INTERNAL LAST BY');
// ---- the outputs
$HD = "NOTES|LAST NOTE BY|PI FEEDBACK|INTERNAL LAST BY|INTERNAL LAST ON|OBSERVA\u{c7}\u{c3}O|OBSERVA\u{c7}\u{c3}O LAST BY";
$eq('O-order', implode('|', array_keys($r['data'][0])), 'ID|TITLE|AMT|DEPT|' . $HD);
$names = explode('|', $HD); $mix = array_reverse($names);
$eq('O-screen-order', implode('|', penumbra_sched_journal_screen_order($res, $mix)), $HD);   // from whatever order: each Notes column, then its two
$html = t_email($r); $tr = t_rows($html);
chk('O-table', (bool)preg_grep('/2026-12-20 Jdoe: The budget is agreed.*asmith.*Ship it/s', $tr), json_encode($tr));
chk('O-inside', strpos($html, 'secret budget word') === false && strpos($html, 'column that is gone') === false, 'a column that stays on the page, or is gone, went out');
chk('O-breaks', (bool)preg_match('~The budget is agreed<br>\n~', $html) && (bool)preg_match('~Ship it<br>\n~', $html), 'each on its own line: ' . substr_count($html, '<br>'));
$jc = penumbra_sched_journal_cols();
$eq('O-typed', count(array_diff(explode('|', $HD), array_keys($jc))), 0);
$pl = n_run($rows, t_state(array(), $VO, array('columnOrder' => array('0', '__JOURNAL_NOTES__nfb1', '1', '__JOURNAL_NOTES', '2', '3', '__JOURNAL_BY____notes', '__JOURNAL_BY____notes__nin1', '__JOURNAL_ON____notes__nin1', '__JOURNAL_NOTES__nac1', '__JOURNAL_BY____notes__nac1'), 'visibleColumns' => array('0', '__JOURNAL_NOTES__nfb1', '1', '__JOURNAL_NOTES', '2'))));
$eq('O-places', implode('|', array_keys($pl['data'][0])), 'ID|PI FEEDBACK|TITLE|NOTES|AMT');
$x = t_xlsx(generate_xlsx_string($r, 'theme-default'));
chk('O-xlsx', strpos($x['rows'][0][1], 'DEPT | NOTES | LAST NOTE BY | PI FEEDBACK') !== false && strpos(json_encode($x), 'secret budget') === false && strpos(json_encode($x), 'Ship it') !== false, json_encode($x));
// a pivot's value filter
$pv = json_encode(pivot_process_data($rows, array('DEPT'), array(), 'AMT', null, array('0' => 'PI feedback > 0', '1' => 'Internal > 1', '2' => 'Internal = budget'), array('sum', 'sum', 'sum')));
$cells = json_decode($pv, true); $sum = array();
foreach (isset($cells['data']) ? $cells['data'] : array() as $dept => $c) $sum[$dept] = isset($c['']['_filteredBuckets']) ? array_column($c['']['_filteredBuckets'], 'count') : 'none';
$eq('P-filters', $sum, array('Math' => array(2, 0, 0), 'Physics' => array(0, 1, 1)));   // rows with a note in the second column, with two in the third, with the word in it
// a filter on a band's sum, with a Notes column's condition in it
$g = _cf_apply_group_summary_filter(array('journalToggleResolver' => $res, 'journalToggleCols' => $r['journalToggleCols'], 'data' => array()), $rows, 'PI feedback > 0 and Sum of AMT > 100', 'DEPT', array('col' => 'AMT', 'type' => 'sum'), 'Sum of AMT');
$eq('B-band', $ids($g['rawData']), '1,2');
$g = _cf_apply_group_summary_filter(array('journalToggleResolver' => $r1['journalToggleResolver'], 'journalToggleCols' => array(), 'data' => array()), $rows, 'Notes = budget and Sum of AMT > 100', 'DEPT', array('col' => 'AMT', 'type' => 'sum'), 'Sum of AMT');
$eq('B-band-old-name', $ids($g['rawData']), '2');
// a column whose name is a number, 0 among them, is found by it as any other: 'found' by the first one's text | count, the second one's text | count; by a word alone; counted
foreach (array('0', '2026') as $num) {
    foreach (array(array($num, 'PI feedback'), array('Notes', $num)) as $nv) {
        $m0 = $MORE; $m0[0]['label'] = $nv[1]; unset($m0[0]['oldLabels']);
        $r0 = n_run($rows, t_state(array(), array('journalNotesLabel' => $nv[0], 'journalNotesMore' => $m0) + $VO)); $rs0 = $r0['journalToggleResolver'];
        $eq("N-called-$num" . ($nv[0] === $num ? '-first' : '-second'), $q('{' . $nv[0] . '} = budget', $rs0) . '|' . $q($nv[0] . ' > 0', $rs0) . '|' . $q('{' . $nv[1] . '} = budget', $rs0) . '|' . $q($nv[1] . ' > 0', $rs0) . '|' . $q('budget', $rs0)
            . '|' . _snippet_dispatch('count', array('{' . $nv[0] . '} > 0'), $rows, array_keys($rows[0]), 'standard') . '|' . _snippet_dispatch('count', array('{' . $nv[1] . '} = budget'), $rows, array_keys($rows[0]), 'standard')
            . '|' . implode(',', array_intersect(array_map('strval', array_keys($r0['data'][0])), array(strtoupper($nv[0]), strtoupper($nv[1])))), '1|1,4|2|1,2|1,2,3|2|1|' . strtoupper($nv[0]) . ',' . strtoupper($nv[1]));
    }
}
// the next task has none
n_run($rows, array('viewOptions' => array()));
$eq('Z-next', json_encode(array(penumbra_sched_notes_col(), penumbra_sched_notes_col(null, true), penumbra_notes_cell_html("a\nb", 'NOTES'))), '["",[],"a\nb"]');
echo "PASS {$GLOBALS['pass']}  FAIL {$GLOBALS['fail']}\n", $GLOBALS['fail'] ? "RED\n" : "GREEN\n";
