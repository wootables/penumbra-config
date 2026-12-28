<?php
// The scheduled outputs' checks: outputs-2, 3, 9, 10, 11 and integrations-10, on the real runner, API, cards and PDF plugin.
// php_ -d extension=zip t_sched.php <mirror (mkmir.py)> <build> [o2,o3,...]
require __DIR__ . '/boot_sched.php';
$ONLY = isset($argv[3]) && $argv[3] !== '' ? array_flip(explode(',', $argv[3])) : null;
$on = function ($g) use ($ONLY) { return $ONLY === null || isset($ONLY[$g]); };
$SHOW = getenv('SHOW') === '1';
$dec = function ($s) { return html_entity_decode((string)$s, ENT_QUOTES, 'UTF-8'); };

// =================================================================================================== outputs-2: totals
if ($on('o2')) {
    $F = array(array('key' => 'step', 'type' => 'text', 'label' => 'Check no'), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Fund'),
        array('key' => 'stat', 'type' => 'pick', 'label' => 'Discount', 'options' => array(array('id' => 'o1', 'label' => '$500'), array('id' => 'o2', 'label' => '25'))),
        array('key' => 'due', 'type' => 'date', 'label' => 'Rate date'));
    $rows = array(); for ($i = 1; $i <= 4; $i++) $rows[] = array('ID' => "P-$i", 'NAME' => "n$i");
    $vals = array('step' => array('P-1' => '1041', 'P-2' => '1042', 'P-3' => '$25 refund', 'P-4' => '2026'), 'rev' => array('P-1' => "1\x1F201455", 'P-2' => "2\x1F201456", 'P-3' => "3\x1FGift (\$)"),
        'stat' => array('P-1' => 'o1', 'P-2' => 'o2'), 'due' => array('P-1' => '2026-01-05'));
    // the three renditions' total rows ("TOTAL..." in the first cell), each as text
    $totals = function ($r) use (&$SHOW) {
        $o = array(); $hd = array_keys($r['data'][0]);
        foreach (t_rows(t_email($r)) as $x) if (preg_match('/^(TOTAL|SUM)/', $x)) $o['email'] = $x;
        foreach (t_rows('<table>' . _renderPdfTotalRow($r['data'], $hd, '', '#fff') . '</table>') as $x) $o['pdf'] = $x;
        $x = t_xlsx(generate_xlsx_string($r, 'theme-default')); foreach ($x['rows'][0] as $l) if (preg_match('/^(TOTAL|SUM)/', $l)) $o['xlsx'] = $l;
        if ($SHOW) print_r($o);
        return $o;
    };
    foreach (array('text' => array(0), 'lookup' => array(1), 'pick list' => array(2), 'all four' => array(0, 1, 2, 3)) as $n => $ix) {
        t_store($vals); $f = array(); foreach ($ix as $i) $f[] = $F[$i];
        $r = t_run($rows, t_state($f, array('journalToggleWho' => ($n === 'all four'))));
        $t = $totals($r); chk("O2-none ($n): no total row in the e-mail, the PDF, the workbook", !$t, json_encode($t));
    }
    $rows3 = $rows; foreach ($rows3 as $i => $x) $rows3[$i]['AMOUNT'] = '$' . (($i + 1) * 100);
    t_store($vals); $r = t_run($rows3, t_state($F, array('journalToggleWho' => true))); $t = $totals($r);
    $ok = count($t) === 3; foreach ($t as $x) if (!preg_match('/^TOTALS[| ]+\$?1,?000(?: SUM)?[| ]*$/', $x)) $ok = false;
    chk('O2-data: the AMOUNT column beside them keeps its total, alone', $ok, json_encode($t));
    // ...in each group of a grouped report
    $rowsG = $rows3; foreach ($rowsG as $i => $x) $rowsG[$i]['DEPT'] = $i < 2 ? 'Math' : 'Physics';
    t_store(array('step' => array('P-1' => '1041', 'P-2' => '$25 refund', 'P-3' => '$7', 'P-4' => '9'))); $r = t_run($rowsG, t_state(array($F[0]), array(), array('groupBy' => 'DEPT'))); $g = array();
    foreach (t_rows(t_email($r)) as $x) if (preg_match('/^TOTALS/', $x)) $g[] = preg_replace('/[| ]+/', ' ', trim($x, ' |'));
    $x = t_xlsx(generate_xlsx_string($r, 'theme-default')); foreach ($x['rows'] as $sh) foreach ($sh as $l) if (preg_match('/^TOTALS/', $l)) $g[] = $l;
    chk('O2-grouped: ...and so in each group of a grouped report', $g === array('TOTALS $300 SUM', 'TOTALS $700 SUM', 'TOTALS | 300', 'TOTALS | 700'), json_encode($g));
    t_store($vals); $r = t_run($rows, t_state($F, array(), array('columnSummaries' => array('__JOURNAL_FIELD__STEP' => 'sum', '__JOURNAL_FIELD__REV' => 'count')))); $t = $totals($r);
    $ok = count($t) === 3; foreach ($t as $x) if (strpos(str_replace(',', '', $x), '4109') === false) $ok = false;
    chk('O2-saved: a Sum saved with the report is still there', $ok, json_encode($t));
    chk('O2-saved-count: ...and a Count', count($t) === 3 && strpos($t['email'], '4 CNT') !== false, json_encode($t));
    // a toggle keeps what it had (its ticks are counted by a name on the list)
    $GLOBALS['DB']['marks'] = array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => 'P-2', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-12-20'));
    $r = t_run($rows, t_state(array(), array('journalToggles' => array(array('key' => 'done', 'label' => 'Count me'))))); $t = $totals($r);
    chk('O2-toggle: a toggle named like a total ("Count me") has the one it had', isset($t['email']) && strpos($t['email'], '1') !== false, json_encode($t));
    unset($GLOBALS['DB']['marks']);
    // notes with an amount in one of them
    $GLOBALS['DB']['notes'] = array(array('ID' => 1, 'ROW_KEY' => 'P-2', 'NOTE_TEXT' => '$500', 'CREATED_BY' => 'jdoe', 'AUTHOR_NAME' => 'J Doe', 'CREATED_AT' => '2026-12-20 09:00:00', 'PARENT_ID' => null));
    $NT = function () use ($rows, $totals) { $r = t_run($rows, t_state(array(), array('journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'journalNotesExport' => true, 'journalRowNotes' => true, 'journalNotesMode' => 'shared'))); return array($r, $totals($r)); };
    list($r, $t) = $NT(); $jc = function_exists('penumbra_sched_journal_cols') ? array_keys(penumbra_sched_journal_cols()) : array();
    chk('O2-notes: notes with an amount in one', penumbra_sched_notes_col() !== '' && !isset($t['email']) && (!function_exists('penumbra_sched_journal_cols') || in_array(strtoupper(penumbra_sched_notes_col()), $jc, true)), json_encode(array(penumbra_sched_notes_col(), $t, $jc)));
    unset($GLOBALS['DB']['notes']);
    // the next task has no journal: a data column of that name is totalled as ever
    $rows4 = $rows; foreach ($rows4 as $i => $x) $rows4[$i]['CHECK NO'] = '$' . ($i + 1);
    $r = t_run($rows4, array('viewOptions' => array())); $t = $totals($r);
    chk('O2-next: the next task\'s data column of the same name is totalled', count($t) === 3 && strpos($t['email'], '10') !== false, json_encode($t));
}

// =================================================================================================== outputs-3: the sort
if ($on('o3')) {
    $F = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer'),
        array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Zeta'), array('id' => 'o2', 'label' => 'Alpha'), array('id' => 'o3', 'label' => 'Mid'))),
        array('key' => 'due', 'type' => 'date', 'label' => 'Due'));
    $tg = array(array('key' => 'done', 'label' => 'Done'));
    $L = array(
        'NUM'  => array('10', '9', '1,234.50', '$200', '(20)', '', '12%', '9'),
        'MDY'  => array('12/5/2025', '3/1/2026', '1/15/2026', '', '10/2/2024', '12/05/2025 14:30', '7/4/1999', 'n/a'),
        'DMON' => array('05-MAR-26', '10-FEB-24', '21-JAN-25', '02-DEC-25', '', '05-MAR-26', '01-JAN-26', '31-DEC-24'),
        'WORD' => array('Item 10', 'Item 9', 'item 2', "\u{c9}mile", '', 'Zed', 'adam', 'R&amp;D'),
        'LINK' => array('@@HTML<a href="x?id=9">Zed &amp; co</a>', '@@HTML<a href="x?id=10">adam</a>', "\u{c9}mile", '@@HTML<b>Bo</b>', '', 'zoe', '@@HTML<a href="x?id=1">Eve</a>', 'mia'),
        'MIX'  => array('10 kg', '9', '10', 'n/a', '', '3/1/2026', 'abc', '-5'),
        'NEST' => array('@@JSON[{"A":1},{"A":2}]', '@@JSON[]', '@@JSON[{"A":1}]', '', '@@JSON[{"A":1},{"A":2},{"A":3}]', '', '@@JSON[{"A":5}]', '@@JSON[]'),
        'TIE'  => array('b', 'a', 'B', 'A', 'b', 'a', 'B', 'A'));
    $rows = array(); for ($i = 0; $i < 8; $i++) { $x = array('ID' => 'P-' . ($i + 1)); foreach ($L as $k => $v) $x[$k] = $v[$i]; $rows[] = $x; }
    $P = function ($a, $p = '') { $o = array(); foreach ($a as $i => $v) if ($v !== null) $o['P-' . ($i + 1)] = ($p === '' ? '' : $p . $i . "\x1F") . $v; return $o; };
    t_store(array('step' => $P(array('12/5/2025', '3/1/2026', '1/15/2026', null, '10/2/2024', 'call', '10', 'n/a')),
        'rev' => $P(array("\u{c9}mile", 'Zed', 'adam', null, "O'Neil", 'eve', 'Adam', 'R&D <x>'), 'id'),
        'stat' => $P(array('o3', 'o1', 'o2', null, 'o1', 'o3', null, 'o2')), 'due' => $P(array('2025-12-05', '2026-03-01', null, '2024-10-02', '2026-01-15', null, '2026-03-01', '1999-07-04'))));
    $on2 = array('2026-12-20', '2025-01-05', '2026-02-11', '2026-02-10', '2024-12-31', '2026-11-02', '2025-10-02', '2025-09-30');
    foreach ($GLOBALS['DB']['fields'] as $i => $x) { $n = (int)substr($x['ROW_KEY'], 2) - 1; $GLOBALS['DB']['fields'][$i]['UPDATED_ON'] = $on2[$n]; $GLOBALS['DB']['fields'][$i]['UPDATED_BY'] = array('zed', 'adam', "\u{c9}mile", 'bo')[$n % 4]; }
    $GLOBALS['DB']['marks'] = array(); foreach (array('P-2', 'P-5', 'P-6') as $k) $GLOBALS['DB']['marks'][] = array('TOGGLE_KEY' => 'done', 'ROW_KEY' => $k, 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-12-20');
    $cso = array(); $state = function ($crit) use ($F, $tg, &$cso) { return t_state($F, array('journalToggleWho' => true, 'journalToggles' => $tg), array('customSortOrders' => $cso, 'sortCriteria' => $crit, 'columnOrder' => array('#', 0, 1, 2, 3, 4, 5, 6, 7, 8), 'visibleColumns' => array('#', 0, 1, 2, 3, 4, 5, 6, 7, 8))); };
    $lv = function ($c, $d) { return array('colIndex' => $c, 'colIdentifier' => $c, 'direction' => $d); };
    $sched = function ($crit) use ($rows, $state) { $r = t_run($rows, $state($crit)); return implode(' ', array_map(function ($x) { return substr($x['ID'], 2); }, $r['data'])); };
    $api = function ($crit) use ($rows, $state) {
        $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/job_' . getmypid() . '.json';
        file_put_contents($f, json_encode(array('get' => array(), 'db' => $GLOBALS['DB']['fields'], 'marks' => $GLOBALS['DB']['marks'], 'rows' => $rows, 'state' => $state($crit))));
        $cmd = array(PHP_BINARY, '-n', '-d', 'extension_dir=' . ini_get('extension_dir'), '-d', 'extension=mbstring', HERE . '/api_sched.php', MIR, BUILD, $f);
        $p = proc_open($cmd, array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pp); $out = stream_get_contents($pp[1]); $err = stream_get_contents($pp[2]); proc_close($p); unlink($f);
        $j = json_decode($out, true); $d = is_array($j) ? (isset($j['data']) ? $j['data'] : $j) : null;
        if (!is_array($d) || !isset($d[0]['ID'])) return 'API: ' . substr($out . $err, 0, 300);
        return implode(' ', array_map(function ($x) { return substr($x['ID'], 2); }, $d));
    };
    $what = array('MDY' => 'dates in a data column (m/d/Y)', 'DMON' => 'dates in a data column (DD-MON-YY)', '__JOURNAL_FIELD__step' => 'a text column', '__JOURNAL_FIELD__rev' => 'a lookup column', '__JOURNAL_ON__step' => 'a "set on" column',
        '__JOURNAL_BY__step' => 'a "set by" column', 'WORD' => 'words with accents', 'LINK' => 'links', 'MIX' => 'numbers, dates and words in one column', 'NUM' => 'numbers', '__JOURNAL_FIELD__stat' => 'a pick list', '__JOURNAL_FIELD__due' => 'a date column',
        'NEST' => 'a nested table', '__JOURNAL_TOGGLE__done' => 'a toggle');
    $got = array();
    foreach ($what as $c => $n) {
        $s = array($sched(array($lv($c, 'asc'))), $sched(array($lv($c, 'desc')))); $a = array($api(array($lv($c, 'asc'))), $api(array($lv($c, 'desc')))); $got[$c] = $s;
        chk("O3-api $n: the e-mail's order is the API's, both ways", $s === $a, 'e-mail ' . implode(' / ', $s) . ' | API ' . implode(' / ', $a));
    }
    $s = $sched(array($lv('TIE', 'desc'), $lv('__JOURNAL_FIELD__step', 'asc'))); $a = $api(array($lv('TIE', 'desc'), $lv('__JOURNAL_FIELD__step', 'asc')));
    chk('O3-api two levels, the second a text column', $s === $a, "e-mail $s | API $a");
    if ($SHOW) print_r($got);
    // the orders in words, so that a fault both share is seen
    chk('O3-text: dates in a text column in time order, after the blanks and the number, before the words', $got['__JOURNAL_FIELD__step'][0] === '4 8 7 5 1 3 2 6', $got['__JOURNAL_FIELD__step'][0]);
    chk('O3-lookup: adam, Adam, Emile, eve, O\'Neil, R&D, Zed', $got['__JOURNAL_FIELD__rev'][0] === '4 3 7 1 6 5 8 2', $got['__JOURNAL_FIELD__rev'][0]);
    // as they were before (numbers, blanks, a pick list, a date column, a nested table, a toggle)
    $keep = array('NUM' => array('6 5 2 8 1 7 4 3', '3 4 7 1 2 8 5 6'), '__JOURNAL_FIELD__stat' => array('2 5 3 8 1 6 4 7', '4 7 1 6 3 8 2 5'), '__JOURNAL_FIELD__due' => array('3 6 8 4 1 5 2 7', '2 7 5 1 4 8 3 6'),
        'NEST' => array('2 4 6 8 3 7 1 5', '5 1 3 7 2 4 6 8'), '__JOURNAL_TOGGLE__done' => array('1 3 4 7 8 2 5 6', '2 5 6 1 3 4 7 8'));
    foreach ($keep as $c => $w) chk("O3-keep $what[$c]: as before", $got[$c] === $w, json_encode($got[$c]));
    // a custom sort order goes by the text a cell shows: values drawn as links or in colour ("@@HTML...") are matched by their words, as on the page
    $cso = array('LINK' => array('values' => array('zoe', 'Eve', 'mia', 'Bo', 'Zed & co', 'adam', "\u{c9}mile")), 'WORD' => array('values' => array('Zed', 'R&D', 'Item 9', 'adam', 'item 2', 'Item 10')));
    foreach (array('LINK' => array('6 7 8 4 1 2 3 5', '5 3 2 1 4 8 7 6'), 'WORD' => array('6 8 2 7 3 1 5 4', '4 5 1 3 7 2 8 6')) as $c => $w) { $s = array($sched(array($lv($c, 'asc'))), $sched(array($lv($c, 'desc')))); $a = array($api(array($lv($c, 'asc'))), $api(array($lv($c, 'desc'))));
        chk("O3-custom $c: a custom sort order, both ways", $s === $w && ($a === $w || $c === 'WORD'), 'e-mail ' . implode(' / ', $s) . ' | API ' . implode(' / ', $a) . ' | want ' . implode(' / ', $w)); }
    $cso = array();
    // a change check never sees the order: the signature's, the diff's rows are the query's
    $r1 = t_run($rows, $state(array($lv('__JOURNAL_FIELD__step', 'asc')))); $r2 = t_run($rows, $state(array($lv('__JOURNAL_FIELD__step', 'desc')))); $r0 = t_run($rows, $state(array()));
    foreach (array(null, array('ID', 'NEXT STEP')) as $w) { $q = array(); foreach (array($r0, $r1, $r2) as $r) $q[] = generate_snapshot_signature(penumbra_signature_rows(journalStripWhoCols($r['data'], $r), $r, $w), $w, true); chk('O3-sig ' . ($w ? 'watched columns' : 'all columns') . ': one signature in any order', count(array_unique($q)) === 1 && $r1['data'] != $r2['data'], json_encode($q)); }
    chk('O3-base: the rows a baseline stores are the query\'s, unsorted', $r1['rawData'] === $rows && $r2['rawData'] === $rows);
    unset($GLOBALS['DB']['marks']);
}

// =================================================================================================== outputs-9: a group's name in the PDF
if ($on('o9')) {
    foreach (array('CONNECTTIMEOUT', 'MAXREDIRS', 'PROTOCOLS', 'SSL_VERIFYHOST', 'SSL_VERIFYPEER', 'TIMEOUT', 'USERAGENT', 'FAILONERROR', 'RETURNTRANSFER') as $i => $c) if (!defined('CURLOPT_' . $c)) define('CURLOPT_' . $c, 1000 + $i);
    if (!defined('CURLPROTO_HTTP')) { define('CURLPROTO_HTTP', 1); define('CURLPROTO_HTTPS', 2); define('CURLPROTO_FTP', 4); define('CURLPROTO_FTPS', 8); }
    require_once BUILD . '/plugins/pdf_generator.php';
    // the e-mail's own grouped PDF lane, its lines lifted from the runner: the first of the three (the other two are a recipient's)
    $src = file(APP . '/schedule_runner.php'); $a = null; $b = null;
    foreach ($src as $i => $l) { if ($a === null && strpos($l, '// Grouped: build array of group chunks for per-page rendering') !== false) $a = $i; if ($a !== null && $b === null && $i > $a && strpos($l, '// Standard: build a single table') !== false) $b = $i; }
    $lane = implode('', array_slice($src, $a, $b - 1 - $a));   // up to "} else {"
    $OPT = array('orientation' => 'landscape', 'paper_size' => 'letter', 'font_name' => 'dejavusans', 'font_size' => 7, 'header_bg' => '#336699', 'header_font' => '#FFFFFF', 'row_text' => 'Rows: 4');
    $long = 'Waiting on the sponsor: they asked for a revised budget justification, two letters of support and a data plan; Jane will send all of it on Monday and call the program officer the day after to be sure it arrived before the deadline.';
    $meas = null;
    $w = function ($txt, $st) use (&$meas) { if (!$meas) { $meas = new TCPDF('L', 'mm', 'LETTER', true, 'UTF-8', false); } $meas->SetFont('dejavusans', $st, 11); return $meas->GetStringWidth($txt); };
    $draw = function ($groups, $o = array()) use ($OPT, $SHOW) { ob_start(); $pdf = penumbra_generate_pdf($groups, 'T', array_merge($OPT, $o)); ob_end_clean(); $pg = array_slice(t_pdf_text($pdf, (isset($o['orientation']) && $o['orientation'] === 'portrait') ? 279.4 : 215.9), 1);   // (the first page is the title's)
        if ($SHOW) foreach ($pg as $i => $p) { echo "-- page ", $i + 1, "\n"; foreach (array_slice($p, 0, 9) as $x) echo '   ', $x[0], ' ', $x[1], ' ', mb_substr($x[2], 0, 130), "\n"; } return $pg; };
    // the heading of a page: what is drawn before the table's first cell ($cell), each run with its right end; false when a run leaves the page or two of one line overlap
    $head = function ($page, $cell, $right = 274.4) use ($w) {
        $h = array(); foreach ($page as $x) { if ($x[2] === $cell) break; $h[] = $x; }
        $ok = true; $line = array(); $txt = '';
        foreach ($h as $x) { $e = $x[0] + $w($x[2], substr($x[2], -2) === ': ' ? 'I' : 'B') - 0.2; if ($e > $right + 1.1) $ok = false;   // (a cell's text starts 1 mm in: a value drawn at the right ends 1 mm past the margin, as before)
            foreach ($line as $l) if (abs($l[1] - $x[1]) < 3.5 && $l[0] < $e && $x[0] < $l[2]) $ok = false; $line[] = array($x[0], $x[1], $e); $txt .= ' ' . $x[2]; }
        $last = $h ? max(array_map(function ($x) { return $x[1]; }, $h)) : 0; $next = null; foreach ($page as $x) if ($x[2] === $cell) { $next = $x[1]; break; }
        return array('ok' => $ok, 'text' => trim(preg_replace('/\s+/', ' ', $txt)), 'lines' => $h, 'gap' => $next === null ? null : $next - $last);
    };
    $F = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer'));
    $rows = array(); for ($i = 1; $i <= 4; $i++) $rows[] = array('ID' => "P-$i", 'AMOUNT' => (string)($i * 100));
    t_store(array('step' => array('P-1' => $long, 'P-2' => $long, 'P-3' => 'Short <50k & more'), 'rev' => array('P-1' => "9\x1FBo")));
    $r = t_run($rows, t_state($F, array(), array('groupBy' => '__JOURNAL_FIELD__step', 'groupAgg' => array('column' => 'AMOUNT', 'type' => 'sum'))));
    $processedData = $r['data']; $viewMode = $r['viewMode']; $groupAggSettings = $r['groupAgg']; $_pdfTheme = $GLOBALS['theme_styles']['theme-default'];
    eval($lane);
    $byLabel = array(); foreach ($_pdfTableHtml as $g) $byLabel[mb_substr($g['label'], 0, 5)] = $g;
    if ($SHOW) foreach ($_pdfTableHtml as $g) echo $g['label'], ' | ', $g['agg'], "\n";
    $pg = $draw($_pdfTableHtml); $L = null; $S = null;
    foreach ($pg as $p) { $h = $head($p, 'ID'); if (strpos($h['text'], 'Waiting') === 0) $L = $h; if (strpos($h['text'], 'Short') === 0) $S = $h; }
    $lab = $byLabel['Waiti']['label'];
    chk('O9-long: the whole name of a group, its count and the summary are on the page, nothing over anything', $L && $L['ok'] && strpos($L['text'], $long) !== false && strpos($L['text'], $lab) !== false && preg_match('/Sum of AMOUNT: 300$/', $L['text']) === 1, json_encode($L));
    chk('O9-long-gap: ...and the table starts under them', $L && $L['gap'] > 4 && $L['gap'] < 16, json_encode($L ? $L['gap'] : null));
    // a short one is drawn as before: name and summary on one line (the places are the old build's)
    $sl = $S ? array_map(function ($x) { return $x[0] . ' ' . $x[1] . ' ' . $x[2]; }, $S['lines']) : null;
    if ($SHOW) print_r($sl);
    chk('O9-short: a short name keeps its place, the summary on the same line at the right', $S && $S['ok'] && count($S['lines']) === 3 && $S['lines'][0][1] === $S['lines'][1][1] && $S['lines'][1][1] === $S['lines'][2][1] && $S['lines'][0][0] < 7 && $S['lines'][2][0] > 260, json_encode($sl));
    // the lengths between: the name fits the page, but not beside the summary
    $tbl = '<table cellpadding="2" border="1"><tr><td>CELLONE</td><td>B</td></tr></table>';
    $cut = function ($n) use ($long) { return trim(mb_substr($long, 0, $n)); };
    $bad = array(); foreach (array(60, 80, 90, 95, 100, 105, 110, 115, 118, 120, 122, 124, 126, 130, 140) as $n) { $p = $draw(array(array('label' => $cut($n) . ' (12 rows)', 'agg' => 'Sum of AMOUNT: $1,234,567.89', 'html' => $tbl))); $h = $head($p[0], 'CELLONE'); if (!$h['ok'] || strpos($h['text'], $cut($n) . ' (12 rows)') === false || !preg_match('/Sum of AMOUNT: \$1,234,567\.89$/', $h['text'])) $bad[$n] = $h['text']; }
    chk('O9-lengths: every length from 60 to 140 characters', !$bad, json_encode($bad));
    $p = $draw(array(array('label' => $long . ' (12 rows)', 'agg' => '', 'html' => $tbl))); $h = $head($p[0], 'CELLONE');
    chk('O9-nosum: a long name without a summary', $h['ok'] && $h['text'] === $long . ' (12 rows)', json_encode($h));
    // (2026-12-25, setaside) a name, and a Mode, of several lines: one line, no line break drawn as a character
    $p = $draw(array(array('label' => "First line\nSecond line (2)", 'agg' => "Mode of T: One\r\n  Two", 'html' => $tbl), array('label' => "A \r\n\r\n B (1)", 'agg' => '', 'html' => $tbl)));
    $h = array(); foreach ($p as $x) { $y = $head($x, 'CELLONE'); $h[] = array($y['ok'], implode('|', array_map(function ($l) { return $l[2]; }, $y['lines']))); }
    chk('O9-lines: a name of several lines is one line, and so is a Mode', $h === array(array(true, 'First line Second line (2)|Mode of T: |One Two'), array(true, 'A B (1)')), json_encode($h));
    $p = $draw(array(array('label' => 'Math (3 rows)', 'agg' => 'Mode of NEXT STEP: ' . htmlspecialchars($long . ' R&D'), 'html' => $tbl))); $h = $head($p[0], 'CELLONE');
    chk('O9-longsum: a summary longer than the page (the Mode of a text column)', $h['ok'] && strpos($h['text'], 'Math (3 rows)') === 0 && strpos($h['text'], 'Mode of NEXT STEP: ' . $long . ' R&D') !== false, json_encode($h));
    $p = $draw(array(array('label' => $long . ' (3 rows)', 'agg' => 'Mode of NEXT STEP: ' . $long, 'html' => $tbl)), array('orientation' => 'portrait')); $h = $head($p[0], 'CELLONE', 210.9);
    chk('O9-both: both long, on a portrait page', $h['ok'] && $h['text'] === $long . ' (3 rows) Mode of NEXT STEP: ' . $long, json_encode($h));
    $bad = array(); foreach (array(60, 100, 110, 115, 118, 120, 122, 124, 126, 130, 140) as $n) { $p = $draw(array(array('label' => $cut($n) . ' (12 rows)', 'agg' => '12 rows over budget, 4 of them new', 'html' => $tbl))); $h = $head($p[0], 'CELLONE'); if (!$h['ok'] || $h['text'] !== $cut($n) . ' (12 rows) 12 rows over budget, 4 of them new') $bad[$n] = $h['text']; }
    chk('O9-plain-lengths: every length beside a summary with no colon', !$bad, json_encode($bad));
    $p = $draw(array(array('label' => $long . ' (3 rows)', 'agg' => '12 rows over budget', 'html' => $tbl))); $h = $head($p[0], 'CELLONE');
    chk('O9-plain: a summary with no colon', $h['ok'] && $h['text'] === $long . ' (3 rows) 12 rows over budget', json_encode($h));
    $url = 'https://example.edu/' . str_repeat('abcdefghij', 30); $p = $draw(array(array('label' => $url . ' (3 rows)', 'agg' => 'Sum of AMOUNT: 300', 'html' => $tbl))); $h = $head($p[0], 'CELLONE');
    chk('O9-word: a name of one long word', $h['ok'] && str_replace(' ', '', $h['text']) === $url . '(3rows)SumofAMOUNT:300', json_encode($h));
    // across a page break: a table of several pages under a long name, and a name longer than a page
    $rw = ''; for ($i = 1; $i <= 90; $i++) $rw .= '<tr><td>R' . $i . '</td><td>x</td></tr>';
    $p = $draw(array(array('label' => $long . ' (90 rows)', 'agg' => 'Sum of AMOUNT: 300', 'html' => '<table cellpadding="2" border="1"><tr><td>CELLONE</td><td>B</td></tr>' . $rw . '</table>'), array('label' => 'Next (1 row)', 'agg' => 'Sum of AMOUNT: 1', 'html' => $tbl)));
    $all = array(); foreach ($p as $x) foreach ($x as $y) $all[] = $y[2]; $h = $head($p[0], 'CELLONE'); $n = 0; for ($i = 1; $i <= 90; $i++) $n += in_array("R$i", $all, true) ? 1 : 0; $z = $head($p[count($p) - 1], 'CELLONE');
    chk('O9-pages: a table over several pages under it: every row, the next group on its own page', count($p) >= 3 && $h['ok'] && $n === 90 && $z['ok'] && $z['text'] === 'Next (1 row) Sum of AMOUNT: 1', count($p) . ' pages, ' . $n . ' rows, ' . json_encode($z['text']));
    $huge = trim(str_repeat($long . ' ', 24)); $p = $draw(array(array('label' => $huge . ' (2 rows)', 'agg' => 'Sum of AMOUNT: 300', 'html' => $tbl)));
    $all = ''; foreach ($p as $x) foreach ($x as $y) $all .= ' ' . $y[2]; $all = preg_replace('/\s+/', ' ', $all);
    chk('O9-break: a name longer than a page goes on over the page break, then the summary, then the table', count($p) >= 2 && strpos($all, $huge . ' (2 rows) Sum of AMOUNT: 300 CELLONE') !== false, count($p) . ' pages ' . substr($all, -200));
}

// =================================================================================================== outputs-10: sheet names
if ($on('o10')) {
    $F = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
    $E = "\u{1F600}";
    $T = array("$E call the sponsor about the budget", "$E$E$E urgent: ask Jane for the letter of support", 'Waiting on the sponsor for the budget', 'waiting on the SPONSOR for the budgets of all', str_repeat($E, 20), 'abcdefghijklmnopqrstuvwxyz' . $E . 'x', 'abcdefghijklmnopqrstuvwxyz' . $E . 'y',
        "\u{4F60}\u{597D}" . str_repeat("\u{4F60}", 30), 'Short', "R&D <50k> 'quoted'", "Caf\u{e9} " . str_repeat("\u{e9}", 40), "\u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467} family leave: ask the dean",
        "$E$E$E urgent: ask Jane for the budget numbers");   // (cut, the same name as the second: " #2" takes its count's place, as before)
    $rows = array(); $v = array(); $n = 0;
    foreach ($T as $i => $t) for ($k = 0; $k < ($i === 2 ? 12 : 1); $k++) { $n++; $rows[] = array('ID' => "P-$n", 'AMOUNT' => '100'); $v["P-$n"] = $t; }
    t_store(array('step' => $v));
    $r = t_run($rows, t_state($F, array(), array('groupBy' => '__JOURNAL_FIELD__step')));
    $x = t_xlsx(generate_xlsx_string($r, 'theme-default')); $units = function ($s) { return strlen(mb_convert_encoding($s, 'UTF-16LE', 'UTF-8')) / 2; };
    if ($SHOW) foreach ($x['names'] as $q) echo '   ', $units($q), ' ', $q, "\n";
    $long = array(); $brk = array(); foreach ($x['names'] as $q) { if ($units($q) > 31) $long[] = $q; if (!mb_check_encoding($q, 'UTF-8') || !preg_match('/ \(\d+\)$| #\d+$/', $q)) $brk[] = $q; }
    chk('O10-units: no sheet name over 31 UTF-16 units', count($x['names']) === count($T) && !$long, json_encode($long, JSON_UNESCAPED_UNICODE));
    chk('O10-text: every name whole characters with its count', !$brk, json_encode($brk, JSON_UNESCAPED_UNICODE));
    chk('O10-unique: every name once, whatever the case', count(array_unique(array_map('mb_strtolower', $x['names']))) === count($x['names']), json_encode($x['names'], JSON_UNESCAPED_UNICODE));
    chk('O10-same: a name of plain letters is cut where it was (31 characters with its count)', in_array('Waiting on the sponsor for (12)', $x['names'], true) && in_array('Short (1)', $x['names'], true), json_encode($x['names'], JSON_UNESCAPED_UNICODE));
}

// =================================================================================================== outputs-11: a baseline from before 2026-12-20
if ($on('o11')) {
    $F = array(array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => "Won't submit"), array('id' => 'o2', 'label' => 'R&D review'), array('id' => 'o3', 'label' => 'Done'), array('id' => 'o4', 'label' => 'R&D "final"'))),
        array('key' => 'step', 'type' => 'text', 'label' => 'Next step'));
    $rows = array(); for ($i = 1; $i <= 4; $i++) $rows[] = array('ID' => "P-$i", 'AMOUNT' => (string)($i * 100), 'NAME' => 'A &amp; ' . $i);
    $A = array('stat' => array('P-1' => 'o1', 'P-2' => 'o2', 'P-3' => 'o3'), 'step' => array('P-1' => "PI's reply", 'P-3' => 'call in <5 days & "ask"'));
    $st = t_state($F); $C = array('STATUS', 'NEXT STEP');
    $case = function ($vals, $watch) use ($rows, $st) { t_store($vals); journalTaskChangeCols($watch); $r = t_run($rows, $st); $w = penumbra_task_change_columns($watch, $r); $r['now'] = journalAddNamedFields($r['rawData'], $r); $r['w'] = $w; $r['over'] = penumbra_signature_rows(journalStripWhoCols($r['data'], $r), $r, $w); $r['sig'] = generate_snapshot_signature($r['over'], $w, true); return $r; };
    $plain = function ($rs) use ($C) { foreach ($rs as $i => $x) foreach ($C as $c) if (isset($x[$c])) $rs[$i][$c] = html_entity_decode($x[$c], ENT_QUOTES, 'UTF-8'); return $rs; };   // as the runner stored them before
    foreach (array('key' => array('ID', 'STATUS'), 'beside the key' => array('ID', 'Status', 'NEXT STEP'), 'ignored' => array('ID', '!STATUS')) as $n => $watch) {
        $r = $case($A, $watch); $old = $plain($r['now']);
        $d1 = penumbra_diff_counts_text(penumbra_compute_snapshot_diff($r['now'], $old, $r['w'])); $d2 = penumbra_diff_counts_text(penumbra_compute_snapshot_diff($r['now'], $r['now'], $r['w']));
        chk("O11-diff ($n): a baseline with the labels as typed reads as unchanged, one of today's too", preg_match('/^0 new, 0 removed, 0 modified/', $d1) === 1 && $d2 === $d1, "$d1 | $d2");
    }
    $watch = array('ID', 'STATUS'); $r = $case($A, $watch); $old = $plain($r['now']); $oldSig = generate_snapshot_signature($plain($r['over']), $r['w'], true); $sr = function_exists('penumbra_signature_read') ? 'penumbra_signature_read' : function ($l) { return $l; };
    chk('O11-sig: the signature of a baseline from before is read as this one\'s', $oldSig !== $r['sig'] && $sr($oldSig, $r['sig'], $r['over'], $r['w'], true) === $r['sig'], $oldSig . ' ' . $r['sig']);
    chk('O11-sig-none: no baseline stays none; today\'s own stays; another run\'s stays itself', $sr(null, $r['sig'], $r['over'], $r['w'], true) === null && $sr($r['sig'], $r['sig'], $r['over'], $r['w'], true) === $r['sig'] && $sr(md5('x'), $r['sig'], $r['over'], $r['w'], true) === md5('x'));
    // ...a row at a time: a big report's rows are not held a second time for it (6,000 rows of 62 columns)
    $big = array(); $pad = array(); for ($k = 0; $k < 60; $k++) $pad['COL_' . $k] = 'v'; for ($i = 0; $i < 6000; $i++) $big[] = array('ID' => "P-$i", 'STATUS' => $r['over'][0]['STATUS']) + $pad;
    $peak = function ($f) { gc_collect_cycles(); $m = memory_get_usage(); memory_reset_peak_usage(); $f(); return (memory_get_peak_usage() - $m) / 1048576; };
    $was = generate_snapshot_signature($plain($big), $watch, true); $now = generate_snapshot_signature($big, $watch, true); $got = null;
    $mSig = $peak(function () use ($big, $watch) { generate_snapshot_signature($big, $watch, true); }); $mRead = $peak(function () use ($big, $watch, $sr, $was, $now, &$got) { $got = $sr($was, $now, $big, $watch, true); });
    chk('O11-memory: reading an old signature takes no second copy of the rows', $was !== $now && $got === $now && $mRead < $mSig + 2, round($mSig, 1) . ' MB for the signature, ' . round($mRead, 1) . ' MB for the reading');
    // a real change is still seen, against either kind of baseline
    $B = $A; $B['stat']['P-2'] = 'o4'; $B['stat']['P-3'] = 'o1'; $q = $case($B, $watch);
    foreach (array('labels as typed' => $old, 'today\'s' => $r['now']) as $n => $base) { $d = penumbra_compute_snapshot_diff($q['now'], $base, $q['w']); chk("O11-change ($n): two labels changed read as two changes", preg_match('/^2 new, 2 removed, 0 modified/', penumbra_diff_counts_text($d)) === 1, penumbra_diff_counts_text($d)); }
    chk('O11-change-sig: ...and the signature differs from either baseline\'s', $sr($oldSig, $q['sig'], $q['over'], $q['w'], true) !== $q['sig'] && $sr($r['sig'], $q['sig'], $q['over'], $q['w'], true) !== $q['sig']);
    // text that looks like the encoding: "&lt;b&gt;" typed is not "<b>"
    $B = $A; $A['step']['P-3'] = '&lt;b&gt;'; $B['step']['P-3'] = '<b>'; $w2 = array('ID', 'NEXT STEP'); $r2 = $case($A, $w2); $q2 = $case($B, $w2); $d = penumbra_diff_counts_text(penumbra_compute_snapshot_diff($q2['now'], $r2['now'], $q2['w']));
    chk('O11-typed: "&lt;b&gt;" changed to "<b>" is a change', preg_match('/^1 new, 1 removed/', $d) === 1 && $q2['sig'] !== $r2['sig'] && $sr($r2['sig'], $q2['sig'], $q2['over'], $q2['w'], true) !== $q2['sig'], $d);
    // a data column's own entities are left alone (query.php sends them encoded, now as then)
    $m = $rows; $m[0]['NAME'] = 'A & 1'; $d = penumbra_diff_counts_text(penumbra_compute_snapshot_diff($rows, $m, array('ID', 'NAME')));
    chk('O11-data: a data column is compared as it was', preg_match('/^1 new, 1 removed/', $d) === 1, $d);
    // the lines shown keep today's text: a row changed elsewhere, the label itself unchanged
    $chg = $old; $chg[1]['AMOUNT'] = '999'; $r = $case($A, array('ID', '!NOTHING', 'STATUS')); $d = penumbra_compute_snapshot_diff($r['now'], $chg, array('ID')); $g = penumbra_build_diff_groups($d, array_keys($r['now'][0]), true); $txt = json_encode($g);
    chk('O11-shown: a row changed in AMOUNT alone lists AMOUNT alone', preg_match('/^0 new, 0 removed, 1 modified/', penumbra_diff_counts_text($d)) === 1 && substr_count($txt, 'was:') === 1, penumbra_diff_counts_text($d) . ' ' . substr_count($txt, 'was:'));
    // one recipient's own e-mail: "Skip if no changes" skips
    $r = $case($A, $watch); $GLOBALS['penumbra_analysis_api'] = $r;
    $opt = array('changes_only' => false, 'skip_no_change' => true, 'change_mode' => 'custom', 'change_columns' => $r['w']);
    $p = penumbra_pr_change_analysis($r['data'], $r['viewMode'], $r['now'], array('id' => 5, 'signature' => $oldSig, 'rows' => null), $opt);
    chk('O11-pr: a recipient whose baseline rows cannot be read is skipped on the old signature', $p['skip'] === true, json_encode(array($p['skip'], $p['log'])));
    $p = penumbra_pr_change_analysis($r['data'], $r['viewMode'], $r['now'], array('id' => 5, 'signature' => $oldSig, 'rows' => $old), $opt); chk('O11-pr-rows: ...and one whose rows can', $p['skip'] === true, json_encode(array($p['skip'], $p['log'])));
    $q = $case($B = array_merge($A, array('stat' => array('P-1' => 'o3', 'P-2' => 'o2', 'P-3' => 'o3'))), $watch); $GLOBALS['penumbra_analysis_api'] = $q;
    $p = penumbra_pr_change_analysis($q['data'], $q['viewMode'], $q['now'], array('id' => 5, 'signature' => $oldSig, 'rows' => $old), $opt); chk('O11-pr-change: a real change goes out', $p['skip'] === false, json_encode(array($p['skip'], $p['log'])));
    unset($GLOBALS['penumbra_analysis_api']);
    // every gate reads its last signature through it (the four of a task's own pool, and a recipient's)
    $src = preg_replace('/\r/', '', file_get_contents(APP . '/schedule_runner.php'));
    preg_match_all('/\n +\$last_signature = (?:penumbra_task_last_signature\(|!empty\(\$(?:drop|dbdump)_snap_rows\))[^\n]*\n(?: *\n)?([^\n]*\n)/', $src, $m); $miss = array(); foreach ($m[1] as $l) if (strpos($l, 'penumbra_signature_read($last_signature, $current_signature') === false) $miss[] = trim($l);
    chk('O11-gates: the e-mail, the snapshot, the file drop and the dump read theirs so', count($m[1]) === 4 && !$miss, count($m[1]) . ' ' . json_encode($miss));
    journalTaskChangeCols(null);
}

// =================================================================================================== integrations-10: a card's guessed title and big number
if ($on('i10')) {
    $F = array(array('key' => 'step', 'type' => 'text', 'label' => 'Next step'), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer'), array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Open'))), array('key' => 'due', 'type' => 'date', 'label' => 'Due'));
    $rows = array(array('PROPOSAL_NO' => '2026-0142', 'ID' => 'P-1', 'TITLE' => 'Grant A', 'AWARD' => '100'), array('PROPOSAL_NO' => '2026-0143', 'ID' => 'P-2', 'TITLE' => 'Grant B', 'AWARD' => '200'));
    $store = function ($step) { t_store(array('step' => $step, 'rev' => array('P-1' => "1\x1FSmith, Jane", 'P-2' => "2\x1FDoe, Kim"), 'stat' => array('P-1' => 'o1'), 'due' => array('P-1' => '2026-12-24'))); };
    // the layout with the journal's columns leading each row, as the table has them
    $run = function ($sent) use ($rows, $F) { $r = t_run($rows, t_state($F, array('journalToggleWho' => true, 'cards' => array('open' => true, 'sent' => $sent)), array('columnOrder' => array('#', 0, 1, 2, 3), 'visibleColumns' => array('#', 0, 1, 2, 3)))); return $r; };
    $cards = function ($r) { $h = t_email($r); $h = preg_replace('~<(style|head)\b.*?</\1>~s', '', $h); $t = trim(preg_replace('/(\s*\|\s*)+/', ' | ', preg_replace('/\s+/', ' ', preg_replace('/<[^>]*>/', ' | ', $h)))); return html_entity_decode($t, ENT_QUOTES, 'UTF-8'); };
    $guess = function ($r, $used, $num) { $have = array(); foreach (array_keys($r['data'][0]) as $k) $have[strtoupper($k)] = $k; return _pnb_cm_guess($have, array(array('name' => null, 'count' => '', 'rows' => $r['data'])), $used, $num); };
    $store(array('P-1' => 'Call the PI', 'P-2' => 'Wait')); $r = $run(array('title' => 'PROJECT_TITLE', 'big' => 'AWARD', 'fields' => array('NEXT STEP')));
    if ($SHOW) echo implode(', ', array_keys($r['data'][0])), "\n", $cards($r), "\n";
    chk('I10-lead: (the journal\'s columns lead the row)', array_search('NEXT STEP', array_keys($r['data'][0]), true) < array_search('PROPOSAL_NO', array_keys($r['data'][0]), true), implode(', ', array_keys($r['data'][0])));
    chk('I10-title: a title whose column was renamed is guessed among the data\'s columns', $guess($r, array('AWARD' => 1), false) === 'PROPOSAL_NO' || $guess($r, array('AWARD' => 1), false) === 'ID', $guess($r, array('AWARD' => 1), false));
    $r2 = $run(array('title' => 'TITLE', 'big' => 'BUDGET')); $store(array('P-1' => '5000', 'P-2' => '6000')); $r2 = $run(array('title' => 'TITLE', 'big' => 'BUDGET'));
    chk('I10-big: a big number whose column was renamed is a data column\'s, not a text column of numbers', $guess($r2, array('TITLE' => 1), true) === 'AWARD', $guess($r2, array('TITLE' => 1), true));
    $store(array('P-1' => '$5,000', 'P-2' => '$6,000')); $r3 = $run(array('title' => 'TITLE', 'big' => 'BUDGET')); chk('I10-big-money: ...nor one of amounts', $guess($r3, array('TITLE' => 1), true) === 'AWARD', $guess($r3, array('TITLE' => 1), true));
    // the cards of the e-mail, and the PDF's: the first words of the first one
    $store(array('P-1' => 'Call the PI', 'P-2' => 'Wait')); $r = $run(array('title' => 'PROJECT_TITLE', 'big' => 'AWARD', 'fields' => array('TITLE'))); $t = $cards($r);
    $p1 = strpos($t, 'Call the PI'); chk('I10-mail: no card of the e-mail is titled "Call the PI"', $p1 === false && strpos($t, 'Grant A') !== false, substr($t, 0, 400));
    $store(array('P-1' => 'Call the PI', 'P-2' => 'Wait')); $r = $run(array('title' => 'TITLE', 'big' => 'AWARD', 'fields' => array('__JOURNAL_FIELD__STEP'))); $t = $cards($r);
    chk('I10-chosen: a card field somebody picked is still there', strpos($t, 'Call the PI') !== false && strpos($t, 'Grant A') !== false, substr($t, 0, 400));
    // nothing left to name the cards but a column ticked as a field, or a number or a date: as on the page (penumbra_cards.js resolve(): tAlt, tAny), not "(blank)"
    $pdf = function ($r) { $p = penumbra_cards_pdf_for($r['data'], $r['viewMode'], 'T'); $h = is_array($p) ? implode(' | ', isset($p['pages']) ? $p['pages'] : $p) : ''; return html_entity_decode(trim(preg_replace('/(\s*\|\s*)+/', ' | ', preg_replace('/\s+/', ' ', preg_replace('/<[^>]*>/', ' | ', $h)))), ENT_QUOTES, 'UTF-8'); };
    $first = function ($t, $v) { return $t !== '' && strpos($t, '(blank)') === false && strpos($t, 'Call the PI') === false && strpos($t, $v) !== false; };
    foreach (array('ticked' => array($rows, array('PROPOSAL_NO', 'ID', 'TITLE'), '2026-0142 | 100'), 'numbers' => array(array(array('ID' => '101', 'BEGUN' => '2026-01-02', 'AWARD' => '100', 'X' => ''), array('ID' => '102', 'BEGUN' => '2026-02-02', 'AWARD' => '200', 'X' => '')), array(), '101 | 100')) as $n => $s) {
        t_store(array('step' => array('P-1' => 'Call the PI', '101' => 'Call the PI')));
        $r = t_run($s[0], t_state($F, array('journalToggleWho' => true, 'cards' => array('open' => true, 'sent' => array('title' => 'PROJECT_TITLE', 'big' => 'AWARD', 'fields' => $s[1]))), array('columnOrder' => array('#', 0, 1, 2, 3), 'visibleColumns' => array('#', 0, 1, 2, 3))));
        $t = $cards($r); chk("I10-$n: a card is still named (the e-mail)", $first($t, $s[2]), substr($t, 0, 400)); $t = $pdf($r); chk("I10-$n-pdf: ...and in the PDF", $t !== '' && strpos($t, '(blank)') === false, substr($t, 0, 400));
    }
    $r = $run(array('title' => 'PROJECT_TITLE', 'big' => 'AWARD', 'sub' => array('PROPOSAL_NO'), 'fields' => array('PROPOSAL_NO', 'ID', 'TITLE'))); $t = $cards($r); chk('I10-ticked-slot: ...not by the column its subtitle shows', $first($t, 'P-1 | 100') || $first($t, 'P-1 | 2026-0142'), substr($t, 0, 400));
}
echo 'TOTAL pass=', $GLOBALS['pass'], ' fail=', $GLOBALS['fail'], "\n";
