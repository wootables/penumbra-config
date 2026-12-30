<?php
// Several Notes columns in the cards of an e-mail and a PDF, in a Custom Code template, in the API's description of a report and in the state a
// caller posts to it. On ntsweep's bench (the real runner).
//   server.py starts it: php -d extension=zip outs.php <mirror (ntsweep/mkmir.py)> <the app>
require dirname(__DIR__) . '/ntsweep/boot_sched.php';
require_once APP . '/penumbra_template.php';
$eq = function ($id, $got, $want) { chk($id, $got === $want, 'got ' . json_encode($got, JSON_UNESCAPED_UNICODE) . ', want ' . json_encode($want, JSON_UNESCAPED_UNICODE)); };
$rows = array(array('ID' => 'A-1', 'TITLE' => 'Alpha', 'AMT' => '$100.00'), array('ID' => 'A-2', 'TITLE' => 'Bravo', 'AMT' => '$200.00'), array('ID' => 'A-3', 'TITLE' => 'Charlie', 'AMT' => '$300.00'));
$n = 0;
$note = function ($rk, $text, $col = null, $by = 'jdoe') use (&$n) { $n++; return array('ID' => $n, 'ROW_KEY' => $rk, 'NOTE_TEXT' => $text, 'CREATED_BY' => $by, 'AUTHOR_NAME' => ucfirst($by), 'CREATED_AT' => '2026-12-20 09:00:00', 'PARENT_ID' => null, 'ATTACH_NAME' => null, 'NOTE_COL' => $col); };
$GLOBALS['HAS_COL'] = true;
$GLOBALS['DB']['notes'] = array($note('A-1', 'first words'), $note('A-1', "PI says <b>go</b>\nsoon", 'nfb1'), $note('A-2', 'only here', 'nfb1'), $note('A-3', 'stays on the page', 'nin1'));
$VO = array('journalRowNotes' => true, 'journalNotesExport' => true, 'journalNotesMore' => array(array('key' => 'nfb1', 'label' => 'PI feedback', 'mode' => 'shared', 'export' => true, 'oldLabels' => array('Feedback')), array('key' => 'nin1', 'label' => 'Internal', 'oldLabels' => array('Private'))));
function o_run($rows, $state) { $r = t_run($rows, $state); penumbra_sched_notes_col($r['journalToggleResolver'] ? journalResolverNotesNames($r['journalToggleResolver']) : ''); return $r; }
$cell = function ($row, $i, $cols) { $c = array(); foreach ($cols as $k) { $h = (string)(isset($row[$k]) ? $row[$k] : ''); $c[strtoupper($k)] = array('raw' => isset($row[$k]) ? $row[$k] : '', 'html' => penumbra_notes_cell_html($h, $k), 'css' => array()); } return array('row' => '', 'cells' => $c); };
$cfg = function ($more = array()) { return penumbra_cards_email_cfg(array('viewOptions' => array('cards' => array('open' => 1, 'size' => 'standard', 'sent' => $more + array('title' => 'TITLE', 'fields' => array('ID')))))); };
$txt = function ($h) { return preg_replace('/\s+/', ' ', trim(html_entity_decode(strip_tags(str_replace(array('<br>', '<br />', '</div>', '</td>'), array(' / ', ' / ', ' | ', ' | '), $h)), ENT_QUOTES, 'UTF-8'))); };

// ---- the cards of an e-mail ---------------------------------------------------------------------------------------------------
$r = o_run($rows, t_state(array(), $VO));
$eq('C-names', array_keys($r['data'][0]), array('ID', 'TITLE', 'AMT', 'NOTES', 'PI FEEDBACK'));
$h = penumbra_cards_email_html($r['data'], false, $cfg(), 'theme-default', $cell); $t = $txt($h['html']);
$eq('C-block-each', array(substr_count($h['html'], '>NOTES</div>'), substr_count($h['html'], '>PI FEEDBACK</div>'), strpos($t, 'stays on the page')), array(1, 2, false));
$a = strpos($h['html'], 'first words'); $b = strpos($h['html'], 'PI says');
chk('C-order', $a !== false && $b !== false && $a < $b, $t);
chk('C-lines', strpos($h['html'], '&lt;b&gt;go&lt;/b&gt;<br>') !== false, $h['html']);
$h = penumbra_cards_email_html($r['data'], false, $cfg(array('size' => 'compact')), 'theme-default', $cell);
chk('C-small-none', strpos($h['html'], 'PI says') === false && strpos($h['html'], 'first words') === false, $txt($h['html']));
// a title that is gone: guessed from the report's own columns, never a Notes column
$g = array_map(function ($x) { return array('NOTES' => 'z', 'PI FEEDBACK' => 'y') + $x; }, $r['data']);
$h = penumbra_cards_email_html($g, false, $cfg(array('title' => 'GONE', 'fields' => array())), 'theme-default', $cell); $t = $txt($h['html']);
chk('C-guess', strpos($t, 'A-1') === 0 && substr_count($h['html'], '>PI FEEDBACK</div>') === 3, $t);
// ---- the PDF: a page a card
$val = function ($raw, $col) { return penumbra_notes_cell_html((string)$raw, $col); };
$p = penumbra_cards_pdf_pages($r['data'], false, $cfg(), 'T', $val);
$t = array_map($txt, $p['pages']);
$eq('P-blocks', array(count($t), substr_count($t[0], 'NOTES |'), substr_count($t[0], 'PI FEEDBACK |'), substr_count($t[1], 'PI FEEDBACK |'), substr_count($t[2], 'PI FEEDBACK |')), array(3, 1, 1, 1, 0));
chk('P-not-in-list', strpos($p['pages'][0], '>PI FEEDBACK</td>') === false && strpos($p['pages'][0], '>NOTES</td>') === false && strpos($p['pages'][0], '>AMT</td>') !== false, $t[0]);
// ---- one column as ever
$r1 = o_run($rows, t_state(array(), array('journalRowNotes' => true, 'journalNotesExport' => true)));
$h = penumbra_cards_email_html($r1['data'], false, $cfg(), 'theme-default', $cell);
$eq('C-one', array(substr_count($h['html'], '>NOTES</div>'), strpos($h['html'], 'PI says')), array(1, false));

// ---- a template -----------------------------------------------------------------------------------------------------------------
$src = function ($vo, $gone = array()) use ($rows) { $r = o_run($rows, t_state(array(), $vo)); $r['rawData'] = $rows; $s = penumbra_tpl_flat_source($r); $o = array(); foreach (array('aliases', 'blanks') as $k) $o[$k] = isset($s[$k]) ? $s[$k] : null; return $s; };
$say = function ($vo, $tpl) use ($src) {
    $s = $src($vo);
    $x = penumbra_tpl_render_body($tpl, $s, function () { return ''; }); return is_array($x) ? implode('', $x) : $x;
};
$one = $say($VO, "{ID}:{Notes}:{PI feedback}:{Feedback}:{Internal}:{Private}:{__JOURNAL_NOTES__nfb1}:{__JOURNAL_NOTES__nin1}:{Nope};");
chk('T-names', preg_match('/^A-1:[^:]*:?[^:]*first words:PI says <b>go<\/b>\nsoon:PI says .*soon:::PI says .*soon::\{Nope\};A-2::only here:only here:::only here::\{Nope\};A-3::::::::\{Nope\};$/s', $one) === 1, $one);
$two = $say($VO, "{ID}:{Internal}:{Private}:{__JOURNAL_NOTES__nin1};");
$eq('T-page-only-blank', $two, "A-1:::;A-2:::;A-3:::;");
$eq('T-old-name', substr_count($say($VO, "{ID}={Feedback};"), 'only here'), 1);
$eq('T-page-name', substr_count($say($VO, "{ID}={__JOURNAL_NOTES__nfb1};"), 'only here'), 1);
$eq('T-unknown', $say($VO, "{ID}={Nope};"), 'A-1={Nope};A-2={Nope};A-3={Nope};');
$first = $VO; unset($first['journalNotesExport']);
$eq('T-first-blank', $say($first, "{ID}={Notes}{__JOURNAL_NOTES};"), 'A-1=;A-2=;A-3=;');
$ren = $first + array('journalNotesLabel' => 'Dean', 'journalNotesOld' => array('Notes'));
$eq('T-first-renamed-blank', $say($ren, "{ID}={Dean}{Notes}{__JOURNAL_NOTES};"), 'A-1=;A-2=;A-3=;');

// ---- the API's description ------------------------------------------------------------------------------------------------------
$d = function ($by, $vo = array(), $cols = null) {
    $st = array('query' => 'SELECT 1 FROM DUAL', 'reportTitle' => 'T', 'groupBy' => $by, 'viewOptions' => $vo + array('journalEnabled' => true, 'journalRowNotes' => true, 'journalNotesMore' => array(
        array('key' => 'nfb1', 'label' => 'Yes, please', 'who' => true, 'oldLabels' => array('Go, no go')), array('key' => 'ngo1', 'label' => 'Gone', 'off' => true))));
    if ($cols) $st['layoutColumnNames'] = $cols;
    $x = penumbraApiDescribe('x', $st, array()); return $x['grouping'] === null ? null : $x['grouping']['by'];
};
$eq('D-first', $d('__JOURNAL_BY____notes,DEPT'), array('Last note by', 'DEPT'));
$eq('D-first-upper', $d('__JOURNAL_ON____NOTES:ym'), array('Last note on:ym'));
$eq('D-first-renamed', $d('__JOURNAL_ON____notes', array('journalNotesLabel' => 'Dean')), array('Dean last on'));
$eq('D-other', $d('DEPT,__JOURNAL_BY____notes__nfb1'), array('DEPT', 'Yes, please last by'));
$eq('D-other-date', $d('__JOURNAL_ON____notes__nfb1:year'), array('Yes, please last on:year'));
$eq('D-comma', $d('Yes, please last by,DEPT', array(), array('DEPT')), array('Yes, please last by', 'DEPT'));
$eq('D-comma-old', $d('DEPT,Go, no go last by', array(), array('DEPT')), array('DEPT', 'Yes, please last by'));
$eq('D-removed', $d('__JOURNAL_BY____notes__ngo1'), array('Gone last by'));
$eq('D-none', $d(''), null);

// ---- a state posted by a caller who may not edit the report (index.php) ----------------------------------------------------------
$ix = str_replace("\r\n", "\n", file_get_contents($argv[2] . '/index.php'));
$a = strpos($ix, "                if (\$pnbEnvJournal === false) \$pnbDecState"); $z = strpos($ix, "            \$state = \$pnbDecState;", (int)$a);
chk('I-lifted', $a !== false && $z !== false, 'the lines were not found');
$post = function ($vo, $may) use ($ix, $a, $z) { $pnbDecState = array('viewOptions' => $vo); $pnbEnvJournal = null; $isAdmin = false; $canEditLoadedReport = $may; eval('if (true) {' . "\n" . substr($ix, $a, $z - $a)); return $pnbDecState['viewOptions']; };
$x = $post($VO, false);
$eq('I-viewer', array(isset($x['journalNotesExport']), array_map(function ($c) { return isset($c['export']); }, $x['journalNotesMore']), $x['journalNotesMore'][0]['label']), array(false, array(false, false), 'PI feedback'));
$eq('I-editor', $post($VO, true), $VO);
$eq('I-odd', array($post(array('journalNotesMore' => 'x'), false), $post(array('journalNotesMore' => array('y', array('export' => 1, 'key' => 'n1'))), false), $post(array(), false)), array(array('journalNotesMore' => 'x'), array('journalNotesMore' => array('y', array('key' => 'n1'))), array()));
// ...and a caller with no sign-in searches only what is sent out
$out = journalResolverNotesOutOnly($r['journalToggleResolver']);
$eq('I-no-sign-in', array(implode(',', array_column(php_apply_search_filter($rows, 'standard', 'stays', null, $out), 'ID')), implode(',', array_column(php_apply_search_filter($rows, 'standard', 'stays', null, $r['journalToggleResolver']), 'ID')), implode(',', array_column(php_apply_search_filter($rows, 'standard', 'PI feedback = only', null, $out), 'ID'))), array('', 'A-3', 'A-2'));
echo "\nPASS: ", $GLOBALS['pass'], '   FAIL: ', $GLOBALS['fail'], "\nRESULT: ", ($GLOBALS['fail'] ? 'RED' : 'GREEN'), "\n";
