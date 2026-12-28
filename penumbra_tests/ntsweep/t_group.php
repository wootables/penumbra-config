<?php
// Server checks for my findings: t_group.php <app dir of a build (mkapp.py)> [only]. The API answers come from api.php (one process each).
$APPDIR = $argv[1]; $ONLY = isset($argv[2]) ? explode(',', $argv[2]) : null;
require __DIR__ . '/boot_group.php';
$P = 0; $F = 0;
function rec($id, $ok, $det = '') {
    global $P, $F; if ($ok) $P++; else $F++;
    echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($det !== '' ? ' - ' . (is_string($det) ? $det : json_encode($det, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) : '') . "\n";
}
function on($g) { global $ONLY; return !$ONLY || in_array($g, $ONLY, true); }
/** The API's answer to one call, decoded (null: no JSON; its text in $GLOBALS['API_RAW']) */
function api($spec) {
    static $n = 0;
    $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/spec_' . getmypid() . '_' . (++$n) . '.json';
    file_put_contents($f, json_encode($spec));
    $ext = str_replace('\\', '/', ini_get('extension_dir'));
    $cmd = '"' . PHP_BINARY . '" -n -d extension_dir="' . $ext . '" -d extension=mbstring "' . __DIR__ . '/api_group.php" "' . APP . '" "' . $f . '" 2>&1';
    $raw = (string)shell_exec($cmd);
    @unlink($f);
    $GLOBALS['API_RAW'] = $raw;
    return json_decode($raw, true);
}
/** {label: rows or sub-map} as a short text: "Math(2) Crop(3)", nested "Math[Open(1) Shut(1)]" */
function shape($d) {
    if (!is_array($d)) return json_encode($d);
    if ($d === array()) return '-';
    if (array_keys($d) === range(0, count($d) - 1)) return 'list(' . count($d) . ')';
    $o = array();
    foreach ($d as $k => $v) $o[] = $k . ((is_array($v) && $v && array_keys($v) !== range(0, count($v) - 1)) ? '[' . shape($v) . ']' : '(' . (is_array($v) ? count($v) : '?') . ')');
    return implode(' ', $o);
}
$ROWS = array(
    array('ID' => 'P-1', 'AMOUNT' => '10', 'DEPT' => 'Crop'), array('ID' => 'P-2', 'AMOUNT' => '20', 'DEPT' => 'Math'),
    array('ID' => 'P-3', 'AMOUNT' => '30', 'DEPT' => 'Crop'), array('ID' => 'P-4', 'AMOUNT' => '40', 'DEPT' => 'Math'),
    array('ID' => 'P-5', 'AMOUNT' => '50', 'DEPT' => 'Crop'));
$SHOW = array('columnOrder' => array('#', 0, 1, 2), 'visibleColumns' => array('#', 0, 1, 2));
$G2 = array('shape' => 'grouped', 'apiv' => '2');

// ---- outputs-8: the summary saved under a journal column's old name -------------------------------------------------
if (on('summary')) {
    $step = array('key' => 'step', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo'));
    $sum = function ($col, $dir, $limit = null) use ($ROWS, $SHOW, $G2, $step) {
        $st = array_merge($SHOW, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => $col, 'type' => 'count'), 'groupSort' => array('key' => 'summary', 'dir' => $dir)));
        if ($limit) $st['groupLimit'] = $limit;
        $a = api(array('get' => $G2, 'rows' => $ROWS, 'fields' => array($step), 'store' => array('step' => array('P-1' => 'x', 'P-3' => 'y', 'P-5' => 'z', 'P-2' => 'w')), 'state' => $st));
        return shape(isset($a['data']) ? $a['data'] : $GLOBALS['API_RAW']);
    };
    $r = array($sum('Next step', 'asc'), $sum('Todo', 'asc'), $sum('Next step', 'desc'), $sum('Todo', 'desc'));
    rec('API-oldsum-asc', $r[0] === 'Math(2) Crop(3)' && $r[1] === $r[0], array('Next step' => $r[0], 'Todo' => $r[1]));
    rec('API-oldsum-desc', $r[2] === 'Crop(3) Math(2)' && $r[3] === $r[2], array('Next step' => $r[2], 'Todo' => $r[3]));
    $l = array($sum('Next step', 'asc', array('n' => 1, 'dir' => 'top', 'other' => true)), $sum('Todo', 'asc', array('n' => 1, 'dir' => 'top', 'other' => true)));
    $tog = function ($type, $dir) use ($ROWS, $SHOW, $G2) {
        $a = api(array('get' => $G2, 'rows' => $ROWS, 'fields' => array(), 'marks' => array(array('TOGGLE_KEY' => 'toggle1', 'ROW_KEY' => 'P-2', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-20'),
            array('TOGGLE_KEY' => 'toggle1', 'ROW_KEY' => 'P-4', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-20')), 'vo' => array('journalToggles' => array(array('key' => 'toggle1', 'label' => 'Reviewed'))),
            'state' => array_merge($SHOW, array('groupBy' => 'DEPT', 'groupAgg' => array('column' => 'Reviewed', 'type' => $type), 'groupSort' => array('key' => 'summary', 'dir' => $dir)))));
        return shape(isset($a['data']) ? $a['data'] : $GLOBALS['API_RAW']);
    };
    // Math: two rows, both ticked; Crop: three, none ("Count of Reviewed" was every row, "Blank of Reviewed" none)
    $t = array($tog('count', 'desc'), $tog('count', 'asc'), $tog('count_blank', 'desc'), $tog('count_blank', 'asc'));
    rec('API-toggle-count', $t[0] === 'Math(2) Crop(3)' && $t[1] === 'Crop(3) Math(2)', array($t[0], $t[1]));
    rec('API-toggle-blank', $t[2] === 'Crop(3) Math(2)' && $t[3] === 'Math(2) Crop(3)', array($t[2], $t[3]));
    rec('API-oldsum-top1', $l[0] === 'Math(2) (Other)(3)' && $l[1] === $l[0], array('Next step' => $l[0], 'Todo' => $l[1]));
}

// ---- integrations-6: a level by a period under an old or internal name ------------------------------------------------
if (on('period')) {
    $due = array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline'));
    $days = array('due' => array('P-1' => '2026-01-15', 'P-2' => '2026-02-01', 'P-3' => '2026-01-20', 'P-4' => '2026-02-11'));
    $by = function ($gb, $rows) use ($SHOW, $G2, $due, $days, $ROWS) {
        $a = api(array('get' => $G2, 'rows' => $rows, 'cols' => array_keys($ROWS[0]), 'fields' => array($due), 'store' => $days, 'state' => array_merge($SHOW, array('groupBy' => $gb))));
        $g = isset($a['meta']['grouping']) ? $a['meta']['grouping'] : (isset($a['grouping']) ? $a['grouping'] : null);
        return array('data' => isset($a['data']) ? shape($a['data']) : substr($GLOBALS['API_RAW'], 0, 300), 'applied' => isset($g['applied']) ? $g['applied'] : null, 'by' => isset($g['by']) ? $g['by'] : null, 'why' => isset($g['reason']) ? $g['reason'] : null);
    };
    $now = $by('Due:ym', $ROWS);
    rec('API-period-now', $now['applied'] === true && strpos($now['data'], 'list') === false && $now['by'] === array('Due:ym'), $now);
    foreach (array('old' => 'Deadline:ym', 'internal' => '__JOURNAL_FIELD__due:ym') as $k => $gb) {
        $x = $by($gb, $ROWS);
        rec('API-period-' . $k, $x['applied'] === true && $x['data'] === $now['data'], $x);
    }
    $x = $by('DEPT,Deadline:ym', $ROWS); $y = $by('DEPT,Due:ym', $ROWS);
    rec('API-period-second', $x['applied'] === true && $x['data'] === $y['data'] && strpos($x['data'], '[') !== false, $x);
    $x = $by('Gone:ym', $ROWS);
    rec('API-period-gone', $x['applied'] === false && strpos((string)$x['why'], '"Gone:ym" names no column') !== false, $x);
    foreach (array('now' => 'Due:ym', 'old' => 'Deadline:ym', 'internal' => '__JOURNAL_FIELD__due:ym') as $k => $gb) {
        $x = $by($gb, array());
        rec('API-empty-' . $k, $x['applied'] === true, $x);
    }
    $x = $by('Gone:ym', array());
    rec('API-empty-gone', $x['applied'] === false && strpos((string)$x['why'], '"Gone:ym" names no column') !== false, $x);
}

// ---- defs-4: a journal column whose name holds a comma ------------------------------------------------------------------
$CF = array(array('key' => 'c1', 'type' => 'text', 'label' => 'Comments, notes', 'oldLabels' => array('City, State')), array('key' => 'due', 'type' => 'date', 'label' => 'Due, final'));
$CS = array('c1' => array('P-1' => 'Smith', 'P-2' => 'Smith', 'P-3' => 'Lee'), 'due' => array('P-1' => '2026-01-15', 'P-2' => '2026-02-01', 'P-3' => '2026-01-20'));
$CVO = array('journalToggles' => array(array('key' => 'rs', 'label' => 'Reviewed, signed')));
$CPL = array(array('key' => 'c1', 'type' => 'text', 'label' => 'Place', 'oldLabels' => array('City, State')), array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Start, end')));
$CMK = array(array('TOGGLE_KEY' => 'rs', 'ROW_KEY' => 'P-1', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-12-20'));
if (on('commaapi')) {
    $by = function ($gb, $rows = null, $CF2 = null) use ($SHOW, $G2, $CF, $CS, $CVO, $CMK, $ROWS) {
        if ($rows === null) $rows = $ROWS;
        if ($CF2 !== null) $CF = $CF2;
        $c = $rows ? array_keys($rows[0]) : array_keys($ROWS[0]);
        $sh = array('columnOrder' => array_merge(array('#'), array_keys($c)), 'visibleColumns' => array_merge(array('#'), array_keys($c)));
        $a = api(array('get' => $G2, 'rows' => $rows, 'cols' => $c, 'fields' => $CF, 'store' => $CS, 'vo' => $CVO, 'marks' => $CMK, 'state' => array_merge($sh, array('groupBy' => $gb))));
        $g = isset($a['meta']['grouping']) ? $a['meta']['grouping'] : (isset($a['grouping']) ? $a['grouping'] : null);
        return array('data' => isset($a['data']) ? shape($a['data']) : substr($GLOBALS['API_RAW'], 0, 300), 'applied' => isset($g['applied']) ? $g['applied'] : null, 'by' => isset($g['by']) ? $g['by'] : null, 'why' => isset($g['reason']) ? $g['reason'] : null);
    };
    $want = 'Lee(1) Smith(2) [Blank](2)';   // the page's order of a text column's groups (patch_ints.py: blank first before)
    foreach (array('label' => 'Comments, notes', 'nospace' => 'Comments,notes', 'internal' => '__JOURNAL_FIELD__c1', 'old' => 'City, State') as $k => $gb) {
        $x = $by($gb); rec('API-comma-' . $k, $x['applied'] === true && $x['data'] === $want, $x);
    }
    $x = $by('__JOURNAL_TOGGLE__rs'); $y = $by('Reviewed, signed');
    rec('API-comma-toggle', $x['data'] === 'Checked(1) Unchecked(4)' && $y['data'] === $x['data'], array($x, $y));
    $x = $by('DEPT,Comments, notes'); $y = $by('Comments, notes,DEPT'); $z = $by('DEPT,Due, final:ym');
    rec('API-comma-second', $x['data'] === 'Crop[Lee(1) Smith(1) [Blank](1)] Math[Smith(1) [Blank](1)]', $x);
    rec('API-comma-first', $y['data'] === 'Lee[Crop(1)] Smith[Crop(1) Math(1)] [Blank][Crop(1) Math(1)]', $y);
    rec('API-comma-period', $z['applied'] === true && strpos($z['data'], 'Crop[') === 0 && count(explode('(', $z['data'])) === 5, $z);
    // two data columns whose names spell it: two levels, as saved
    $two = array(); foreach ($ROWS as $r) $two[] = $r + array('COMMENTS' => 'c' . $r['ID'][2] % 2, 'NOTES' => 'n');
    $x = $by('COMMENTS,NOTES', $two); rec('API-comma-two-columns', $x['by'] === array('COMMENTS', 'NOTES') && strpos($x['data'], '[n(') !== false, $x);
    // ...one of the two: the journal's column
    $one = array(); foreach ($ROWS as $r) $one[] = $r + array('COMMENTS' => 'c' . $r['ID'][2] % 2);
    $x = $by('Comments, notes', $one); rec('API-comma-one-column', $x['data'] === $want, $x);
    $x = $by('Comments, notes', array()); $y = $by('__JOURNAL_FIELD__c1', array());
    rec('API-comma-empty', $x['applied'] === true && $y['applied'] === true, array($x, $y));
    // renamed since, to a name without a comma: the grouping saved before still finds it
    $x = $by('City, State', null, $CPL); $y = $by('DEPT,City, State', null, $CPL); $z = $by('Start, end:ym', null, $CPL);
    rec('API-comma-renamed', $x['data'] === $want && strpos($y['data'], 'Crop[Lee(1) Smith(1) [Blank](1)]') === 0 && $z['applied'] === true && count(explode('(', $z['data'])) === 4, array($x, $y, $z));
}
// ...in a scheduled send (the fetch's own steps)
if (on('commamail')) {
    $run = function ($gb, $rows = null, $more = array(), $CF2 = null) use ($SHOW, $CF, $CS, $CVO, $CMK, $ROWS) {
        if ($rows === null) $rows = $ROWS;
        if ($CF2 !== null) $CF = $CF2;
        t_store($CS); $GLOBALS['DB']['marks'] = $CMK;
        $c = array_keys($rows[0]);
        $sh = array('columnOrder' => array_merge(array('#'), array_keys($c)), 'visibleColumns' => array_merge(array('#'), array_keys($c)));
        $GLOBALS['penumbra_jt_resolver_memo'] = array();
        $r = t_run($rows, t_state($CF, array_merge(array('journalToggleWho' => false, 'journalRowNotes' => false), $CVO), array_merge($sh, array('groupBy' => $gb), $more)));
        if ($r['viewMode'] !== 'grouped') return $r['viewMode'];
        $o = array(); foreach ($r['data'] as $k => $rows2) $o[] = $k . '(' . count(isset($rows2['rows']) ? $rows2['rows'] : $rows2) . ')';
        return implode(' | ', $o);
    };
    $want = 'Lee(1) | Smith(2) | [Blank](2)';   // the e-mail's own label order
    foreach (array('label' => 'Comments, notes', 'nospace' => 'Comments,notes', 'internal' => '__JOURNAL_FIELD__c1', 'old' => 'City, State') as $k => $gb) {
        $x = $run($gb); rec('MAIL-comma-' . $k, $x === $want, $x);
    }
    $x = $run('__JOURNAL_TOGGLE__rs'); $y = $run('Reviewed, signed'); rec('MAIL-comma-toggle', $x === 'Checked(1) | Unchecked(4)' && $y === $x, array($x, $y));
    $x = $run('DEPT,Comments, notes'); rec('MAIL-comma-second', $x === 'Crop > Lee(1) | Crop > Smith(1) | Crop > [Blank](1) | Math > Smith(1) | Math > [Blank](1)', $x);
    $x = $run('DEPT,Due, final:ym'); rec('MAIL-comma-period', substr_count($x, 'Crop > ') === 2 && substr_count($x, 'Math > ') === 2, $x);
    $two = array(); foreach ($ROWS as $r) $two[] = $r + array('COMMENTS' => 'c' . $r['ID'][2] % 2, 'NOTES' => 'n');
    $x = $run('COMMENTS,NOTES', $two); rec('MAIL-comma-two-columns', $x === 'c0 > n(2) | c1 > n(3)', $x);
    $x = $run('City, State', null, array(), $CPL); $y = $run('DEPT,City, State', null, array(), $CPL); $z = $run('Start, end:ym', null, array(), $CPL);
    rec('MAIL-comma-renamed', $x === $want && strpos($y, 'Crop > Lee(1) | Crop > Smith(1)') === 0 && substr_count($z, '(') === 3, array($x, $y, $z));
    $x = $run('DEPT'); rec('MAIL-plain', $x === 'Crop(3) | Math(2)', $x);
}
// ---- table-1: the groups' order in the API and in a scheduled send (the page's own expected orders, p_group.js dategsort) -------------
// (information only, asked for by name) the order of the groups by label: a capital, a small letter, a blank
if ($ONLY && in_array('labels', $ONLY, true)) {
    $lr = array(); foreach (array('cherry', 'Banana', '', 'apple', 'Date', 'Banana') as $i => $w) $lr[] = array('ID' => 'L-' . $i, 'WORD' => $w, 'KIND' => $i % 2 ? 'one' : 'Two');
    foreach (array(null, array('n' => 2, 'dir' => 'top', 'other' => false)) as $lim) foreach (array('asc', 'desc') as $d) foreach (array('WORD', 'KIND,WORD') as $gb) {
        $st = array_merge(array('columnOrder' => array('#', 0, 1, 2), 'visibleColumns' => array('#', 0, 1, 2)), array('groupBy' => $gb, 'groupSort' => array('key' => 'label', 'dir' => $d)));
        if ($lim) $st['groupLimit'] = $lim;
        $a = api(array('get' => $G2, 'rows' => $lr, 'state' => $st));
        t_store(array()); $GLOBALS['DB']['marks'] = array(); $GLOBALS['penumbra_jt_resolver_memo'] = array();
        $r = t_run($lr, t_state(array(), array('journalToggleWho' => false, 'journalRowNotes' => false), $st));
        echo "info  $gb $d" . ($lim ? ' Top 2' : '') . "  API: " . shape($a['data']) . '   MAIL: ' . implode(' | ', array_keys($r['data'])) . "\n";
    }
}
if (on('order')) {
    $PI = array('Adams', 'Baker', 'Clark', 'Dunn');
    $ORA = array('Adams' => '30-JAN-26', 'Baker' => '02-DEC-26', 'Clark' => '15-MAR-26', 'Dunn' => '01-DEC-25');
    $DUE = array('Adams' => '2026-11-20', 'Baker' => '2026-03-15', 'Clark' => '2026-07-04', 'Dunn' => '2026-01-09');
    $AMT = array('Adams' => array(20, 20, 20), 'Baker' => array(100, 600, 700), 'Clark' => array(1, 2, 9000), 'Dunn' => array(5, 300, 301));
    $WORD = array('Adams' => 'pear', 'Baker' => 'Fig', 'Clark' => 'apple', 'Dunn' => 'fig');
    $fr = array(); $due = array();
    for ($i = 0; $i < 36; $i++) {
        $p = $PI[$i % 4]; $n = (int)floor($i / 4); $id = 'R-' . ($i + 1);
        $fr[] = array('ID' => $id, 'TITLE' => $p, 'STATUS' => array('Open', 'Closed', 'Held')[$n % 3], 'APPROVED' => $n === 1 ? $ORA[$p] : '15-DEC-27',
            'AMOUNT' => '$' . number_format($AMT[$p][$n % 3], 2, '.', ''), 'WORD' => $n < 5 ? $WORD[$p] : 'zz ' . $n);
        if ($n === 2) $due[$id] = $DUE[$p]; elseif ($n > 2 && $n < 5 + ($i % 4)) $due[$id] = '2027-05-0' . ($n - 2);
    }
    $fld = array(array('key' => 'due', 'type' => 'date', 'label' => 'Due'));
    $cols = array('columnOrder' => array('#', 0, 1, 2, 3, 4, 5), 'visibleColumns' => array('#', 0, 1, 2, 3, 4, 5));
    $names = function ($tree) { $o = array(); foreach ($tree as $k => $v) $o[] = (string)$k; return implode(' ', $o); };
    $mailTree = function ($gb, $agg, $sort, $limit) use ($fr, $fld, $due, $cols) {
        t_store(array('due' => $due)); $GLOBALS['DB']['marks'] = array(); $GLOBALS['penumbra_jt_resolver_memo'] = array();
        $st = array_merge($cols, array('groupBy' => $gb, 'groupAgg' => $agg, 'groupSort' => $sort)); if ($limit) $st['groupLimit'] = $limit;
        $r = t_run($fr, t_state($fld, array('journalToggleWho' => false, 'journalRowNotes' => false), $st));
        $o = array();
        foreach ($r['data'] as $k => $v) { $s = explode(' > ', (string)$k); if (!isset($o[$s[0]])) $o[$s[0]] = array(); if (isset($s[1])) $o[$s[0]][$s[1]] = $v; }
        return $o;
    };
    $apiTree = function ($gb, $agg, $sort, $limit) use ($fr, $fld, $due, $cols, $G2) {
        $st = array_merge($cols, array('groupBy' => $gb, 'groupAgg' => $agg, 'groupSort' => $sort)); if ($limit) $st['groupLimit'] = $limit;
        $a = api(array('get' => $G2, 'rows' => $fr, 'fields' => $fld, 'store' => array('due' => $due), 'state' => $st));
        $o = array();
        foreach ((array)(isset($a['data']) ? $a['data'] : array()) as $k => $v) $o[$k] = (is_array($v) && $v && array_keys($v) !== range(0, count($v) - 1)) ? $v : array();
        return $o;
    };
    $S = function ($k, $d) { return array('key' => $k, 'dir' => $d); };
    $A = function ($c, $t) { return array('column' => $c, 'type' => $t); };
    foreach (array(
        array('due', 'TITLE', $A('Due', 'min'), $S('summary', 'asc'), null, 'Dunn Baker Clark Adams'),
        array('due-top2', 'TITLE', $A('Due', 'min'), $S('summary', 'asc'), array('n' => 2, 'dir' => 'top', 'other' => true), 'Dunn Baker (Other)'),
        array('oracle', 'TITLE', $A('APPROVED', 'min'), $S('summary', 'desc'), null, 'Baker Clark Adams Dunn'),
        array('median', 'TITLE', $A('AMOUNT', 'median'), $S('summary', 'desc'), null, 'Baker Dunn Adams Clark'),
        array('range', 'TITLE', $A('AMOUNT', 'range'), $S('summary', 'desc'), null, 'Clark Baker Dunn Adams'),
        array('stddev', 'TITLE', $A('AMOUNT', 'stddev'), $S('summary', 'asc'), null, 'Adams Dunn Baker Clark'),
        array('blank', 'TITLE', $A('Due', 'count_blank'), $S('summary', 'asc'), null, 'Dunn Clark Baker Adams'),
        array('mode', 'TITLE', $A('WORD', 'mode'), $S('summary', 'asc'), null, 'Clark Baker Dunn Adams'),
        array('mode-desc', 'TITLE', $A('WORD', 'mode'), $S('summary', 'desc'), null, 'Adams Baker Dunn Clark'),
        array('mode-top1', 'TITLE', $A('WORD', 'mode'), $S('summary', 'desc'), array('n' => 1, 'dir' => 'top', 'other' => false), 'Adams'),
        array('mode-number', 'TITLE', $A('AMOUNT', 'antimode'), $S('summary', 'asc'), null, 'Clark Dunn Adams Baker'),
        array('count-tie', 'TITLE', null, $S('count', 'desc'), null, 'Adams Baker Clark Dunn'),
        // twelve rows in each; Open is met first
        array('count-tie2', 'STATUS', null, $S('count', 'desc'), null, 'Closed Held Open'),
        array('count-tie-top1', 'STATUS', null, $S('count', 'desc'), array('n' => 1, 'dir' => 'top', 'other' => false), 'Closed'),
        array('sum-tie', 'STATUS', $A('AMOUNT', 'count_blank'), $S('summary', 'desc'), null, 'Closed Held Open'),
        array('inner-sum', 'TITLE,STATUS', $A('AMOUNT', 'sum'), $S('summary', 'desc'), null, 'Clark[Held Closed Open] Baker[Held Closed Open] Dunn[Held Closed Open] Adams[Closed Held Open]'),
        array('inner-mode', 'TITLE,STATUS', $A('AMOUNT', 'mode'), $S('summary', 'desc'), null, 'Adams[Closed Held Open] Baker[Held Closed Open] Clark[Held Closed Open] Dunn[Held Closed Open]'),   // (level 0's Modes are ties)
        array('inner-za', 'TITLE,STATUS', null, $S('label', 'desc'), null, 'Dunn[Open Held Closed] Clark[Open Held Closed] Baker[Open Held Closed] Adams[Open Held Closed]'),
        array('inner-az', 'TITLE,STATUS', null, $S('label', 'asc'), null, 'Adams[Closed Held Open] Baker[Closed Held Open] Clark[Closed Held Open] Dunn[Closed Held Open]'),
        array('inner-count', 'TITLE,APPROVED:year', $A('AMOUNT', 'sum'), $S('count', 'asc'), null, 'Adams[2026 2027] Baker[2026 2027] Clark[2026 2027] Dunn[2025 2027]'),
        array('inner-count-desc', 'TITLE,APPROVED:year', $A('AMOUNT', 'sum'), $S('count', 'desc'), null, 'Adams[2027 2026] Baker[2027 2026] Clark[2027 2026] Dunn[2027 2025]'),
    ) as $c) {
        foreach (array('API' => $apiTree, 'MAIL' => $mailTree) as $who => $f) {
            $tr = $f($c[1], $c[2], $c[3], $c[4]); if ($c[0] === 'inner-mode') ksort($tr);
            $o = array(); foreach ($tr as $k => $v) $o[] = $k . ($v ? '[' . $names($v) . ']' : '');
            rec($who . '-order-' . $c[0], implode(' ', $o) === $c[5], implode(' ', $o) . (implode(' ', $o) === $c[5] ? '' : '   want ' . $c[5]));
        }
    }
}

// ---- table-1: equal groups by label as it reads (cells come HTML-encoded), and a Mode of a group with groups under it --------------------------
if (on('ties')) {
    $PE = PENUMBRA_GROUP_PATH_SEP;
    $dec = function ($x) { return html_entity_decode((string)$x, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
    $two = function ($rows, $st) use ($G2, $PE, $dec) {
        $n = count($rows[0]);
        $st = array_merge(array('columnOrder' => array_merge(array('#'), range(0, $n - 1)), 'visibleColumns' => array_merge(array('#'), range(0, $n - 1))), $st);
        t_store(array()); $GLOBALS['DB']['marks'] = array(); $GLOBALS['penumbra_jt_resolver_memo'] = array();
        $r = t_run($rows, t_state(array(), array('journalToggleWho' => false, 'journalRowNotes' => false), $st));
        $m = array();
        foreach ($r['data'] as $k => $v) { $q = explode($PE, (string)$k); if (!isset($m[$dec($q[0])])) $m[$dec($q[0])] = array(); if (isset($q[1])) $m[$dec($q[0])][] = $dec($q[1]); }
        $a = api(array('get' => $G2, 'rows' => $rows, 'state' => $st)); $p = array();
        foreach ((array)(isset($a['data']) ? $a['data'] : array()) as $k => $v) { $p[$dec($k)] = array(); if (is_array($v) && $v && array_keys($v) !== range(0, count($v) - 1)) foreach ($v as $j => $w) $p[$dec($k)][] = $dec($j); }
        $t = function ($x) { $o = array(); foreach ($x as $k => $v) $o[] = $k . ($v ? '[' . implode(', ', $v) . ']' : ''); return implode(' | ', $o); };
        return array('MAIL' => $t($m), 'API' => $t($p));
    };
    $er = array();
    foreach (array('A&amp;B', '&gt;20K', '10K-20K', '&lt;10K') as $i => $b) foreach (array('One', 'Two') as $k) $er[] = array('ID' => 'E-' . count($er), 'KIND' => $k, 'BAND' => $b, 'AMOUNT' => '$5.00');
    $bySum = array('groupAgg' => array('column' => 'AMOUNT', 'type' => 'sum'), 'groupSort' => array('key' => 'summary', 'dir' => 'desc'));
    // rows in the report's order: Adams (Open, zebra), (Closed, apple); Baker: mango twice. Asc: Adams's band reads apple, desc: zebra
    $mr = array();
    foreach (array(array('Adams', 'Open', 'zebra'), array('Adams', 'Closed', 'apple'), array('Baker', 'Open', 'mango'), array('Baker', 'Closed', 'mango')) as $x) $mr[] = array('ID' => 'M-' . count($mr), 'PI' => $x[0], 'STATUS' => $x[1], 'WORD' => $x[2]);
    // a text column of days and numbers: its first value says which of the two a Min is. Asc: Adams's band reads 10, desc: 2026-05-01
    $xr = array();
    foreach (array(array('Adams', 'Open', '2026-05-01'), array('Adams', 'Closed', '10'), array('Baker', 'Open', '500'), array('Baker', 'Closed', '500')) as $x) $xr[] = array('ID' => 'X-' . count($xr), 'PI' => $x[0], 'STATUS' => $x[1], 'WORD' => $x[2]);
    $min = function ($d) { return array('groupBy' => 'PI,STATUS', 'groupAgg' => array('column' => 'WORD', 'type' => 'min'), 'groupSort' => array('key' => 'summary', 'dir' => $d)); };
    // a spread of nothing three times over (100.10 three times has no exact mean), and totals that are the same money
    $sr = array();
    foreach (array('Clark' => array(1, 2, 3), 'Baker' => array(5, 5, 5), 'Adams' => array(100.1, 100.1, 100.1)) as $p => $l) foreach ($l as $v) $sr[] = array('ID' => 'S-' . count($sr), 'PI' => $p, 'AMOUNT' => '$' . number_format($v, 2));
    $cr = array();
    foreach (array('Clark' => array(.7, 0, 0), 'Baker' => array(.3, .2, .1), 'Adams' => array(.1, .2, .3)) as $p => $l) foreach ($l as $v) $cr[] = array('ID' => 'C-' . count($cr), 'PI' => $p, 'AMOUNT' => '$' . number_format($v, 2));
    $one = function ($t) { return array('groupBy' => 'PI', 'groupAgg' => array('column' => 'AMOUNT', 'type' => $t), 'groupSort' => array('key' => 'summary', 'dir' => 'asc')); };
    $mode = function ($t, $d) { return array('groupBy' => 'PI,STATUS', 'groupAgg' => array('column' => 'WORD', 'type' => $t), 'groupSort' => array('key' => 'summary', 'dir' => $d)); };
    foreach (array(
        array('enc-count', $er, array('groupBy' => 'BAND', 'groupSort' => array('key' => 'count', 'dir' => 'desc')), '<10K | >20K | 10K-20K | A&B'),   // (2026-12-26, grpnum) equal ones by name as on the page: signs before digits
        array('enc-sum', $er, array('groupBy' => 'BAND') + $bySum, '<10K | >20K | 10K-20K | A&B'),
        array('enc-inner', $er, array('groupBy' => 'KIND,BAND') + $bySum, 'One[<10K, >20K, 10K-20K, A&B] | Two[<10K, >20K, 10K-20K, A&B]'),
        array('enc-top2', $er, array('groupBy' => 'BAND', 'groupLimit' => array('n' => 2, 'dir' => 'top', 'other' => false)) + $bySum, '<10K | >20K'),
        array('mode-asc', $mr, $mode('mode', 'asc'), 'Adams[Closed, Open] | Baker[Closed, Open]'),
        array('mode-desc', $mr, $mode('mode', 'desc'), 'Adams[Open, Closed] | Baker[Closed, Open]'),
        array('antimode-desc', $mr, $mode('antimode', 'desc'), 'Adams[Open, Closed] | Baker[Closed, Open]'),
        array('mintext-asc', $xr, $min('asc'), 'Adams[Closed, Open] | Baker[Closed, Open]'),
        array('mintext-desc', $xr, $min('desc'), 'Adams[Open, Closed] | Baker[Closed, Open]'),
        array('spread', $sr, $one('stddev'), 'Adams | Baker | Clark'),
        array('cents', $cr, $one('sum'), 'Adams | Baker | Clark'),
        array('mode-top1', $mr, $mode('mode', 'desc') + array('groupLimit' => array('n' => 1, 'dir' => 'top', 'other' => false)), 'Adams[Open, Closed]'),
    ) as $c) foreach ($two($c[1], $c[2]) as $who => $got) rec($who . '-ties-' . $c[0], $got === $c[3], $got . ($got === $c[3] ? '' : '   want ' . $c[3]));
}

// ---- table-9: a scheduled send's filter on a group summary ---------------------------------------------------------------------------------
if (on('sumfilter')) {
    $fr = array(); $word = array(); $day = array();
    foreach (array('Adams' => array(array(100, 'Call the PI', '2026-01-15'), array(100, 'Call the PI', '2026-01-15'), array(500, 'Sent', '')),
                   'Baker' => array(array(2000, 'Draft->Final', '2026-03-02'), array(2000, 'Draft->Final', '2026-03-02'), array(7, '', '2026-04-01')),
                   'Clark' => array(array(5, '', ''), array(5, '', ''), array(5, '', ''))) as $p => $list) {
        foreach ($list as $x) {
            $id = 'R-' . (count($fr) + 1);
            $fr[] = array('ID' => $id, 'PI' => $p, 'AMOUNT' => '$' . number_format($x[0], 2));
            if ($x[1] !== '') $word[$id] = $x[1];
            if ($x[2] !== '') $day[$id] = $x[2];
        }
    }
    $fld = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'), array('key' => 'due', 'type' => 'date', 'label' => 'Due'));
    $try = function ($col, $type, $filter) use ($fr, $fld, $word, $day) {
        t_store(array('step' => $word, 'due' => $day)); $GLOBALS['DB']['marks'] = array(); $GLOBALS['penumbra_jt_resolver_memo'] = array();
        $r = t_run($fr, t_state($fld, array('journalToggleWho' => false, 'journalRowNotes' => false), array('columnOrder' => array('#', 0, 1, 2), 'visibleColumns' => array('#', 0, 1, 2),
            'groupBy' => 'PI', 'groupAgg' => array('column' => $col, 'type' => $type))));
        $o = apply_search_filter_via_raw($r, $filter);
        $k = array(); foreach ((array)$o['data'] as $g => $v) $k[] = is_int($g) ? '#' . $g : $g;
        return $k ? implode(' ', $k) : '-';
    };
    $cases = array(
        array('label-stddev', 'AMOUNT', 'stddev', 'Std Dev of AMOUNT > 100', 'Adams Baker'),
        array('label-blank', 'Next step', 'count_blank', 'Blank of Next step = 0', 'Adams'),
        array('label-blank2', 'Next step', 'count_blank', 'Blank of Next step >= 1', 'Baker Clark'),
        array('label-old', 'AMOUNT', 'stddev', 'stddev of AMOUNT > 100', 'Adams Baker'),
        array('label-median', 'AMOUNT', 'median', 'Median of AMOUNT > 1,000', 'Baker'),
        array('label-sum', 'AMOUNT', 'sum', 'Sum of AMOUNT > 1000', 'Baker'),
        array('mode-is', 'Next step', 'mode', "Mode of Next step = 'Call the PI'", 'Adams'),
        array('mode-case', 'Next step', 'mode', "Mode of Next step = 'call THE pi'", 'Adams'),
        array('mode-isnt', 'Next step', 'mode', "Mode of Next step != 'Call the PI'", 'Baker Clark'),
        array('mode-contains', 'Next step', 'mode', 'Mode of Next step contains final', 'Baker'),
        array('mode-whole', 'Next step', 'mode', 'Mode of Next step = //Draft->Final//', 'Baker'),
        array('mode-regex', 'Next step', 'mode', 'Mode of Next step = /^(?:Sent|Call the PI)$/', 'Adams'),
        array('mode-empty', 'Next step', 'mode', 'Mode of Next step = empty', 'Clark'),
        array('mode-filled', 'Next step', 'mode', 'Mode of Next step != empty', 'Adams Baker'),
        array('mode-number', 'AMOUNT', 'mode', 'Mode of AMOUNT > 500', 'Baker'),
        array('mode-equal', 'AMOUNT', 'mode', 'Mode of AMOUNT = 100', 'Adams'),
        array('mode-zero', 'AMOUNT', 'mode', 'Mode of AMOUNT = 0', '-'),
        array('mode-day', 'Due', 'mode', 'Mode of Due = 01/15/2026', 'Adams'),
        array('mode-after', 'Due', 'mode', 'Mode of Due > 2026-02', 'Baker'),
        array('antimode', 'Next step', 'antimode', 'Antimode of Next step = Sent', 'Adams'),
        array('mode-and-row', 'Next step', 'mode', "Mode of Next step = Sent AND AMOUNT > 400", 'Adams'),
    );
    foreach ($cases as $c) { $x = $try($c[1], $c[2], $c[3]); rec('MAIL-sf-' . $c[0], $x === $c[4], $c[3] . ' keeps ' . $x . ($x === $c[4] ? '' : ', want ' . $c[4])); }
}

// ---- groups ordered by a summary of a column the layout hides (2026-12-24): a data column, a journal column, one saved under its old name; the same order as when it
// shows, a limit keeps the same groups, two levels too, and the column stays out of what is sent
if (on('hidden')) {
    $J = array('__JOURNAL_FIELD__due', '__JOURNAL_FIELD__step', '__JOURNAL_TOGGLE__rev'); $who = array('P-2' => 'w', 'P-4' => 'w', 'P-1' => 'x');
    $fs = array(array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline')), array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
    $dt = array('P-1' => '2026-09-01', 'P-2' => '2026-05-01', 'P-4' => '2026-06-01'); $vo = array('journalToggles' => array(array('key' => 'rev', 'label' => 'Reviewed')), 'journalToggleWho' => false, 'journalRowNotes' => false);
    $mk = array(); foreach (array('P-1', 'P-3', 'P-5', 'P-2') as $x) $mk[] = array('TOGGLE_KEY' => 'rev', 'ROW_KEY' => $x, 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-20');
    foreach (array('AMOUNT' => array('sum', 'asc'), 'Due' => array('max', 'asc'), 'Deadline' => array('max', 'asc'), 'Next step' => array('count_blank', 'asc'), 'Reviewed' => array('count', 'asc')) as $col => $o) {
        $out = array();
        foreach (array('shown', 'hidden') as $h) foreach (array('', 'limit', 'levels') as $k) {
            $vis = $h === 'shown' ? array_merge(array('#', 0, 1, 2), $J) : ($col === 'AMOUNT' ? array_merge(array('#', 0, 2), $J) : array('#', 0, 1, 2));
            $st = array('columnOrder' => array_merge(array('#', 0, 1, 2), $J), 'visibleColumns' => $vis, 'groupBy' => $k === 'levels' ? 'DEPT,ID' : 'DEPT', 'groupAgg' => array('column' => $col, 'type' => $o[0]), 'groupSort' => array('key' => 'summary', 'dir' => $o[1]))
                + ($k === 'limit' ? array('groupLimit' => array('n' => 1, 'dir' => 'top', 'other' => false)) : array());
            t_store(array('due' => $dt, 'step' => $who)); $GLOBALS['DB']['marks'] = $mk;
            $r = t_run($ROWS, t_state($fs, $vo, $st)); $a = api(array('get' => $G2, 'rows' => $ROWS, 'fields' => $fs, 'store' => array('due' => $dt, 'step' => $who), 'marks' => $mk, 'vo' => $vo, 'state' => $st));
            $first = function ($m) use (&$first) { while (is_array($m) && $m && !isset($m['ID'])) $m = reset($m); return is_array($m) ? implode(',', array_keys($m)) : '?'; };
            $out['mail'][$k][$h] = implode(' ', array_keys($r['data'])); $out['api'][$k][$h] = shape($a['data'] ?? $GLOBALS['API_RAW']);
            if ($h === 'hidden') { $hd = $col === 'Deadline' ? 'Due' : $col; $out['kept'][] = stripos($first($r['data']), $hd) === false && ($col !== 'AMOUNT' || stripos($first($a['data'] ?? array()), $hd) === false) && strpos($first($r['data']), 'DEPT') !== false; }   // (the API always sends the journal's)
        }
        rec("HID-mail $col", $out['mail']['']['hidden'] === 'Math Crop' && $out['mail']['limit']['hidden'] === 'Math' && $out['mail']['levels']['hidden'] === $out['mail']['levels']['shown'] && strpos($out['mail']['levels']['hidden'], 'Math') === 0, $out['mail']);
        rec("HID-api $col", $out['api']['']['hidden'] === 'Math(2) Crop(3)' && $out['api']['limit']['hidden'] === 'Math(2)' && $out['api']['levels']['hidden'] === $out['api']['levels']['shown'], $out['api']);
        rec("HID-stays-hidden $col", !in_array(false, $out['kept'], true), $out['kept']);
    }
    // ...two columns whose names differ by case alone: the first is the one read, whichever shows; a number inside a nested table, hidden or not; &plain=1 too
    $R2 = array(array('ID' => 'P-1', 'DEPT' => 'Crop', 'Amount' => '900', 'AMOUNT' => '1', 'ACTIVE' => '@@JSON[{"PT_ID":"1","PCT":"50"}]'), array('ID' => 'P-2', 'DEPT' => 'Math', 'Amount' => '20', 'AMOUNT' => '7', 'ACTIVE' => '@@JSON[{"PT_ID":"2","PCT":"10"},{"PT_ID":"3","PCT":"5"}]'),
        array('ID' => 'P-3', 'DEPT' => 'Crop', 'Amount' => '1', 'AMOUNT' => '3', 'ACTIVE' => '@@JSON[]'), array('ID' => 'P-4', 'DEPT' => 'Zoo', 'Amount' => '50', 'AMOUNT' => '900', 'ACTIVE' => '@@JSON[{"PT_ID":"4","PCT":"99"}]'), array('ID' => 'P-5', 'DEPT' => 'Math', 'Amount' => '3', 'AMOUNT' => '2', 'ACTIVE' => '@@JSON[]'));
    foreach (array('second-hidden' => array(3, 'AMOUNT', 'Crop Zoo Math'), 'second-hidden-moved' => array(3, 'AMOUNT', 'Crop Zoo Math', array('#', 0, 1, 3, 2, 4)), 'first-hidden' => array(2, 'Amount', 'Crop Zoo Math'), 'nested-hidden' => array(4, 'PCT', 'Zoo Crop Math'), 'nested-shown' => array(9, 'PCT', 'Zoo Crop Math')) as $k => $c) {
        $st = array('columnOrder' => $c[3] ?? array('#', 0, 1, 2, 3, 4), 'visibleColumns' => array_values(array_diff(array('#', 0, 1, 2, 3, 4), array($c[0]))), 'groupBy' => 'DEPT', 'groupAgg' => array('column' => $c[1], 'type' => 'sum'), 'groupSort' => array('key' => 'summary', 'dir' => 'desc'));
        t_store(array()); $GLOBALS['DB']['marks'] = array(); $r = t_run($R2, t_state(array(), array(), $st)); $o = array('mail' => implode(' ', array_keys($r['data']))); $gone = true;
        foreach (array('grouped' => $G2, 'v1' => array(), 'plain' => $G2 + array('plain' => '1')) as $g => $get) {
            $a = api(array('get' => $get, 'rows' => $R2, 'fields' => array(), 'state' => $st)); $d = isset($a['data']) && is_array($a['data']) ? $a['data'] : array(); $o[$g] = $d ? implode(' ', array_keys($d)) : $GLOBALS['API_RAW'];
            $f = $d ? reset($d) : array(); $f = $f ? reset($f) : array(); if ($c[0] !== 9 && array_key_exists(array_keys($R2[0])[$c[0]], (array)$f)) $gone = false;
        }
        rec("HID-name $k", array_unique(array_values($o)) === array($c[2]), $o); if ($c[0] !== 9) rec("HID-name-gone $k", $gone);
    }
    // ...a level split by a delimiter lists a row in several of its groups: the group above it is ranked with each row once (2026-12-24, joined with grpbands)
    $R3 = array(array('ID' => 'P-1', 'DEPT' => 'Open', 'TAGS' => 'A|B|C', 'AMOUNT' => '200'), array('ID' => 'P-2', 'DEPT' => 'Open', 'TAGS' => 'A|B', 'AMOUNT' => '100'), array('ID' => 'P-3', 'DEPT' => 'Shut', 'TAGS' => 'A', 'AMOUNT' => '400'),
        array('ID' => 'P-4', 'DEPT' => 'Wait', 'TAGS' => 'B', 'AMOUNT' => '500'), array('ID' => 'P-5', 'DEPT' => 'Shut', 'TAGS' => 'C', 'AMOUNT' => '200'), array('ID' => 'P-6', 'DEPT' => 'Shut', 'TAGS' => 'A', 'AMOUNT' => '100'));
    foreach (array('summary' => 'Shut Wait Open', 'count' => 'Shut Open Wait') as $k => $want) foreach (array('shown', 'hidden') as $h) {
        $st = array('columnOrder' => array('#', 0, 1, 2, 3), 'visibleColumns' => $h === 'shown' ? array('#', 0, 1, 2, 3) : array('#', 0, 1, 2), 'groupBy' => 'DEPT,TAGS:dpipe', 'groupAgg' => array('column' => 'AMOUNT', 'type' => 'sum'), 'groupSort' => array('key' => $k, 'dir' => 'desc'));
        t_store(array()); $r = t_run($R3, t_state(array(), array(), $st)); $m = array(); foreach (array_keys($r['data']) as $x) $m[strtok((string)$x, ' ')] = 1;
        rec("HID-once $k $h", implode(' ', array_keys($m)) === $want, implode(' ', array_keys($m)));   // (the API sends such a grouping flat, and says so)
    }
    penumbra_sched_jrn_hidden_reset(); $GLOBALS['DB']['marks'] = array();   // (as each run does as it starts)
}

// ---- table x-2: a rewrite() template with a renamed column's old name, in a scheduled send -----------------------------------------------------
if (on('rewrite')) {
    $rows = array(array('ID' => 'R1', 'AWARD' => 'A1', "NEXT ACTION" => 'Call <the> PI'), array('ID' => 'R2', 'AWARD' => 'A2', 'NEXT ACTION' => ''));
    _snippet_journal_toggles(array('colNames' => array(), 'whoNames' => array('NEXT ACTION'), 'colMeta' => array(), 'whoMeta' => array(array('kind' => 'field', 'key' => 'nextstep', 'name' => 'NEXT ACTION')),
        'aliasMap' => array('NEXT STEP' => 'NEXT ACTION')));
    $do = function ($s, $rows) { $p = prepare_rewrite_rules(parse_rewrite_rules($s), array_keys($rows[0]), $rows); $o = array(); foreach ($rows as $i => $r) $o[] = json_encode(apply_rewrite_to_row($r, $i, $p)); return implode(' ', $o); };
    $a = $do("rewrite(AWARD, '{val} ({Next step})')", $rows); $b = $do("rewrite(AWARD, '{val} ({Next action})')", $rows);
    rec('MAIL-rw-old-name', $a === $b && strpos($a, 'Call') !== false, array($a, $b));
    $own = array(); foreach ($rows as $r) $own[] = $r + array('NEXT STEP' => 'own');
    rec('MAIL-rw-own-column', strpos($do("rewrite(AWARD, '{val} ({Next step})')", $own), '(own)') !== false, $do("rewrite(AWARD, '{val} ({Next step})')", $own));
}
echo "TOTAL pass=$P fail=$F\n";
