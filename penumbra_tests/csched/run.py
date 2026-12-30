# =============================================================================
# CSCHED SUITE (2026-11-01, the card gap list's item 7, part 3) - the scheduled email's cards
#
# A report saved showing cards (viewOptions.cards.open + .sent, js/penumbra_cards.js savedView) emails those cards:
# penumbra_cards_email.php, wired into schedule_runner.php's generate_report_html (the email body alone). test_csched.php
# runs the include on its own (the runner is NEVER required: Oracle and mail) with the runner's delimiter split lifted,
# the real theme registry, and checks the runner's wiring by source; the theme roles' parity with the browser's.
#
# test_tilestyle.php (2026-12-06, emailtwo): a report's own <style> on its scheduled tiles. Edge reads what it hides, as the render
# worker does on the server, and the mail has to be the browser's own of the same pivot, letter for letter (half a minute).
#
#   py -3 run.py                  candidate = LIVE (penumbra_cards_email.php, schedule_runner.php, js/penumbra_cards.js)
#   py -3 run.py --stage DIR      a stage in the app layout (each file from DIR when there, else live)
#   py -3 run.py --control        live: expects every new check red (no include there yet)
#   py -3 run.py --mutants | --mutant NAME | --mutant 'ts-*'     (with --stage DIR: mutate the stage)
# Writes nothing to the webroot (mutants run on copies in %TEMP%).
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
ABSENT = {'P-lint-runner'}   # holds on live too
# (cmsize, 2026-11-01) the include is live (csched 4bb5714): the control now expects THIS round's checks red on live and
# every other green; P-budget measures a card by the new layout (either way on live)
NEW = {'P-paritySize', 'P-cols', 'P-compact', 'P-big', 'P-cardThemed', 'P-large', 'P-xlType'}
NEW = set()   # (cmsize is LIVE since 3fd86cf: the control expects every check green)
NEW = {'P-pillThemed', 'P-pillRuled'}   # (cfb8: the pill outlined as on screen)
NEW = set()   # (cfb8 is LIVE since e1c835f: the control expects every check green)
NEW = {'P-cfgSentSize', 'P-notes'}   # (csz: the size shown at save, the notes)
NEW = set()   # (csz is LIVE since 4cda1d2: the control expects every check green)
NEW = {'P-cutNoHeads', 'P-rankFast', 'S-changeNoCards'}   # (cnest sweep: the cut's headings, the rank's search, change analysis as tables)
NEW = set()   # (cnest is LIVE since ab526da: the control expects every check green)
NEW = {'P-pctShown'}   # (csw2: a Percent format's bar by its shown text)
NEW = set()   # (csw2 is LIVE since a7d63c3: the control expects every check green)
NEW = {'P-groupAgg', 'S-aggWired'}   # (cleft: the group summary on the card email's headings)
NEW = set()   # (cleft is LIVE since 4300d47: the control expects every check green)
NEW = {'P-edge', 'P-edgePick'}   # (cedge: the status edge on the scheduled email's cards)
NEW = set()   # (cedge is LIVE since ac211e9: the control expects every check green)
NEW_CPDF = {'P-pdfPages', 'P-pdfPill', 'P-pdfSafe', 'P-pdfBar', 'P-pdfGrouped', 'P-pdfCap', 'P-pdfNone', 'P-pdfFor', 'P-pdfNotes', 'P-pdfRender', 'S-pdfWired',
            'S-pdfChange', 'P-pdfFormat', 'P-pdfArray'}   # (cpdf: the scheduled PDF's cards; the sweep's three)
NEW = NEW | NEW_CPDF   # (cpdf) add, never replace
NEW = NEW - NEW_CPDF   # (cpdf is LIVE since 3c9c516: the control expects every check green)
NEW_CSWEEP3 = {'P-arrayCells', 'P-noWarnings'}   # (csweep3: array cells in the email's and the PDF's cards; P-noWarnings reads live's warning on them)
NEW = NEW | NEW_CSWEEP3   # (csweep3) add, never replace
NEW = NEW - NEW_CSWEEP3   # (csweep3 is LIVE since fb50302: the control expects every check green)
NEW_MAILHID = {'P-hidBlank'}   # (mailhid: a value hidden by its highlight mails blank)
NEW = NEW | NEW_MAILHID   # (mailhid) add, never replace
NEW = NEW - NEW_MAILHID   # (mailhid is LIVE since c4cc721: the control expects every check green)
NEW_PVSCHED = {'P-pvCapture', 'P-pvCaptureHl', 'P-pvTiles', 'P-pvSetup', 'P-pvParent', 'P-pvEmail', 'P-pvEmailHl', 'P-pvEmailSize', 'P-pvEmailCut',
               'P-pvPdfPages', 'P-pvPdfCap', 'P-pvPdfFor', 'P-pvPdfRender', 'P-pvCfg', 'S-pvWired', 'S-pvSaved', 'P-pvEmailHid'}   # (pvsched: a pivot saved showing its tiles; P-pvSame holds on live - no recorder there)
NEW = NEW | NEW_PVSCHED   # (pvsched) add, never replace
NEW = NEW - NEW_PVSCHED   # (pvsched is LIVE since 6636ed1: the control expects every check green)
NEW_HIDFIX = {'P-hidImp', 'P-hidImpFlat', 'P-pvEmailHidImp'}   # (hidfix: a fill ruled "!important" still hides its own colour's text)
NEW = NEW | NEW_HIDFIX   # (hidfix) add, never replace
NEW = NEW - NEW_HIDFIX   # (hidfix is LIVE since 12d2785: the control expects every check green)
NEW_TILEGAP = {'P-pvBlankCol', 'P-pvPdfBlankCol'}   # (tilegap: a blank column keeps its line, as the tile on screen; P-pvBlankColNoLabels holds on live)
NEW = NEW | NEW_TILEGAP   # (tilegap) add, never replace
NEW_PDFGAPS = {'S-pvDropCtx', 'P-pvPdfHid', 'P-pdfLogTable'}   # (pdfgaps: a drop's pivot PDF as tiles; a tile page's hidden value blank; the table's log line)
NEW = NEW | NEW_PDFGAPS   # (pdfgaps) add, never replace
NEW = NEW - NEW_PDFGAPS   # (pdfgaps is LIVE since 0b11424: the control expects every check green)
NEW = NEW - NEW_TILEGAP   # (tilegap is LIVE since 31fc7e8: the control expects every check green)
NEW_EMAILTWO = {'T-have'} | {'T-' + x for x in ('style cfg askNoData askSheets askMarkup askArgs askTheme askStyleEnds lineHidden lineJoined lineBlank aroundText lineHighlight lineNoLabels topParts '
                'barWords tileHidden tileAllHidden cut sameWhenNothing askNoStyle fail capCounted cap tooMany noSheet once onceBound asBrowser asBrowserHides noWarnings').split()} | {'S-tsClient'}
NEW = NEW | NEW_EMAILTWO   # (emailtwo) a report's own <style> on the scheduled tiles: add, never replace
NEW = NEW - NEW_EMAILTWO   # (emailtwo is LIVE since 4a3a8c5: the control expects every check green)
NEW_SUMDEC = {'P-chipsText'}   # (2026-12-21, sumdec) a list's chips keep their text, as on screen (P-chipsOnce holds on live)
NEW = NEW | NEW_SUMDEC   # (sumdec) add, never replace
NEW = NEW - NEW_SUMDEC   # (sumdec is LIVE since e6782ec: the control expects every check green)
EITHER = {'P-budget'}
MUTANTS = {
    'm-open': ([('inc', "    if (!$c || empty($c['open']) || !isset($c['sent']) || !is_array($c['sent'])) return null;", "    if (!$c || !isset($c['sent']) || !is_array($c['sent'])) return null;")], ['P-cfgNoOpen']),
    'm-theme': ([('inc', "        $o[$role] = (is_string($v) && preg_match(", "        $o[$role] = (false && preg_match(")], ['P-themeDark', 'P-themeAll']),
    'm-paritydef': ([('inc', "'text' => array('text-main', '#222222')", "'text' => array('text-main', '#000000')")], ['P-parityTheme']),
    'm-cols': ([('inc', "'compact' => array('cols' => 4,", "'compact' => array('cols' => 3,")], ['P-compact', 'P-paritySize']),
    # (cmsize) Large laid out as Standard (the user's report) / the title's type fixed / the padding fixed
    'm-large': ([('inc', "'large' => array('cols' => 2, 'pad' => '14px 16px', 'title' => 15,", "'large' => array('cols' => 2, 'pad' => '11px 12px', 'title' => 13,")], ['P-large', 'P-paritySize']),
    'm-type': ([('inc', "'<div style=\"font-size:' . $ms['title'] . 'px;font-weight:bold;", "'<div style=\"font-size:14px;font-weight:bold;")], ['P-large', 'P-xlType']),
    # (cfb8, the user: the pill not honoured) the pill filled again, no outline
    'm-pill': ([('inc', "'border:1px solid ' . ($ps !== '' ? 'transparent' : $th['text']) . ';' . ($ps !== '' ? $ps : 'color:' . $th['text'] . ';')", "($ps !== '' ? $ps : 'background-color:' . $th['alt'] . ';color:' . $th['text'] . ';')")], ['P-pillThemed', 'P-pillRuled']),
    # (csz) the size shown at save ignored / no notes on the cards
    'm-sentsize': ([('inc', "(isset($x['size']) && in_array($x['size'],", "(false && in_array($x['size'],")], ['P-cfgSentSize']),
    'm-notes': ([('inc', "            foreach ($notes as $nn) if (_pnb_cm_text($C($nn)['raw']) !== '') $h .= ", "            foreach ($notes as $nn) if (false) $h .= ")], ['P-notes']),
    'm-pad': ([('inc', "border-radius:8px;padding:' . $ms['pad'] . ';", "border-radius:8px;padding:10px 12px;")], ['P-cardThemed', 'P-large', 'P-xlType']),
    'm-chips': ([('inc', "$id = ($chips && isset($cfg['lists'][$n])) ? $cfg['lists'][$n] : '';", "$id = '';")], ['P-chips']),
    'm-htmlchips': ([('inc', "if ($id === '' || substr($raw, 0, 2) === '@@' || strpos($raw, '<') !== false ||", "if ($id === '' ||")], ['P-chipsHtmlKept']),
    'm-hidden': ([('inc', "    $pick = function ($n) use ($have) { return ($n !== '' && isset($have[$n])) ? $n : ''; };", "    $pick = function ($n) use ($have) { return $n; };")], ['P-noWarnings']),
    # (2026-11-29) m-budget / m-heads / m-rowcss / ps-cut re-anchored: cardsweep c139e02 (2026-11-19) sizes a card by $add (its
    # <tr></tr> counted) and skips a cut group's heading; cardsweep2 95f2fcf took the row's text styles through _pnb_cm_css.
    'm-budget': ([('inc', "            if ($budget > 0 && $bytes + $add > $budget) { $cut = true; continue; }\n            $bytes += $add; $shown++; $cells[] = $card;\n", "            $bytes += $add; $shown++; $cells[] = $card;\n")], ['P-budget']),
    'm-heads': ([('inc', "        if ($sc['name'] !== null && !$cut) {\n", "        if (false) {\n")], ['P-groupHeads']),
    'm-rank': ([('inc', "    return (($a + $lo - 1) / 2) / ($n - 1) * 100;", "    return $lo / $n * 100;")], ['P-bars', 'P-rankSame']),   # (cnest: re-anchored)
    # (cnest sweep) the cut's headings / the rank's scan back / change analysis as cards
    'cn-heads': ([('inc', "        if ($cut && !$cells) continue;   // (cnest sweep)", "        // (cnest sweep)")], ['P-cutNoHeads']),
    'cn-scan': ([('inc', "    $lo = 0; $hi = $n; while ($lo < $hi) { $md = ($lo + $hi) >> 1; if ($vals[$md] < $v) $lo = $md + 1; else $hi = $md; }", "    $lo = 0; while ($lo < $n && $vals[$lo] < $v) $lo++; for ($w = 0; $w < $n; $w++) { $vals[$w] = $vals[$w]; }")], ['P-rankFast']),
    'cn-change': ([('run', "                    $GLOBALS['penumbra_cards_email'] = null;   // (cnest sweep)", "                    // (cnest sweep)")], ['S-changeNoCards']),
    # (csw2) the bar's shown percentage: not passed / not read
    'w2-pctcall': ([('inc', "$vals, $rc['html']);", "$vals);")], ['P-pctShown']),
    'w2-pctread': ([('inc', "    if ($st !== '' && preg_match", "    if (false && preg_match")], ['P-pctShown']),
    'l3-aggfn': ([('inc', "$_ga = $aggFn ? $aggFn($rows, $path) : null;", "$_ga = null;")], ['P-groupAgg']),   # (cleft)
    'l3-aggdec': ([('inc', "html_entity_decode((string)$_ga, ENT_QUOTES, 'UTF-8')", "(string)$_ga")], ['P-groupAgg']),
    'l3-aggcall': ([('run', "strlen($html)) : 0, $_cardsAgg);", "strlen($html)) : 0);")], ['S-aggWired']),
    'm-labels': ([('inc', "($cfg['nolabels'] ? '' :", "(false ? '' :")], ['P-nolabels']),
    # (cedge) the edge left off / picked by contrast alone / the card's own colour kept
    'ed-pmail': ([('inc', "($eg !== '' ? 'border-left:4px solid ' . _pnb_cm_h($eg) . ';' : '')", "''")], ['P-edge']),
    'ed-pchroma': ([('inc', "        if ($ch >= 24) { if ($ch > $bc) { $bc = $ch; $best = $v; } }\n        elseif ($k > $gk) { $gk = $k; $grey = $v; }\n", "        if ($k > $gk) { $gk = $k; $grey = $v; }\n")], ['P-edgePick']),
    'ed-pown': ([('inc', "        if ($k < 1.05) continue;\n", "")], ['P-edgePick']),
    'm-rowcss': ([('inc', "            $cs = $rw ? _pnb_cm_css($rw, array('background-color',", "            $cs = false ? _pnb_cm_css($rw, array('background-color',")], ['P-rowCss']),
    # schedule_runner.php
    'm-pdf': ([('run', "($isEmail && $viewMode !== 'pivot' && !empty($data)", "($viewMode !== 'pivot' && !empty($data)")], ['S-bodyOnly']),
    'm-guard': ([('run', "function_exists('penumbra_cards_email_cfg') ? penumbra_cards_email_cfg($state) : null;", "penumbra_cards_email_cfg($state);")], ['S-globalGuarded']),
    'm-cell': ([('run', "'html' => penumbra_notes_cell_html(formatCellContent($cellValue), $colName),", "'html' => formatCellContent($cellValue),")], ['S-sameCell']),
    # (cpdf) the cap ignored / its note page gone / the pill or the list left off / a pivot as cards / the plugin's cards
    # mode off / its pages landscape / a site not asking
    'pd-cap': ([('inc', "            if ($shown >= $max) break 2;", "            if (false) break 2;")], ['P-pdfCap']),
    'pd-note': ([('inc', "    if ($cut) {\n        $left = $total - $shown;", "    if (false) {\n        $left = $total - $shown;")], ['P-pdfCap']),
    'pd-pill': ([('inc', "($pw ? '<td width=\"' . $pw . '%\" align=\"center\"", "(false ? '<td width=\"' . $pw . '%\" align=\"center\"")], ['P-pdfPill']),
    'pd-list': ([('inc', "                if (in_array(strtoupper((string)$col), $notes, true)) continue;", "                continue;")], ['P-pdfPages']),
    'pd-pivot': ([('inc', "    if ($viewMode === 'pivot') return penumbra_cards_pdf_tiles_for($data, $reportTitle);", "    if (false) return penumbra_cards_pdf_tiles_for($data, $reportTitle);")], ['P-pdfFor', 'P-pvPdfFor']),   # (pvsched: re-aimed at the pivot's route)
    'pd-mode': ([('pdf', "        if (!empty($cardPages)) {", "        if (false) {")], ['P-pdfRender']),
    'pd-land': ([('pdf', "                $pdf->AddPage('P');", "                $pdf->AddPage();")], ['P-pdfRender']),
    'pd-site': ([('run', "                                            'card_pages' => (function_exists('penumbra_cards_pdf_for') ? penumbra_cards_pdf_for($prData, $prViewMode, $reportTitle) : null)   // (cpdf)\n", "")], ['S-pdfWired']),
    # (cpdf sweep) a recipient's change analysis as cards / the column format skipped / an array cell warning again
    'pd-change': ([('run', "                                        $GLOBALS['penumbra_cards_email'] = null;   // (cpdf sweep) this recipient's was/now tables, never cards (as the broadcast's)\n", "")], ['S-pdfChange']),
    'pd-format': ([('inc', "        if (function_exists('penumbra_email_cell_format')) $raw = penumbra_email_cell_format(strtoupper((string)$col), $raw);", "        //")], ['P-pdfFormat']),
    'pd-array': ([('inc', "    $s = is_array($raw) ? (string)json_encode($raw) : (string)$raw;", "    $s = (string)$raw;")], ['P-noWarnings']),
    # (csweep3) an empty array read as a value again / the email card's value cast on an array again
    'w3-emptyarr': ([('inc', "    if (is_array($raw) && !$raw) return '';", "    if (false) return '';")], ['P-arrayCells']),
    'w3-valarr': ([('inc', "                if (is_array($c['raw'])) return '<span style=\"' . $st . '\">' . $c['html'] . '</span>';", "                if (false) return '';")], ['P-arrayCells', 'P-noWarnings']),
    # (pvsched) the record off / no value recorded / no highlight / no Grand Total / the HTML touched while recording
    'ps-cap': ([('run', "    $_pcap = (isset($GLOBALS['penumbra_pivot_capture']) && is_array($GLOBALS['penumbra_pivot_capture']))", "    $_pcap = (false && is_array($GLOBALS['penumbra_pivot_capture']))")], ['P-pvCapture', 'P-pvTiles']),
    'ps-cell': ([('run', "if ($_pcap !== null) { $_pcb = \"{$tdDataCss} background-color: {$bg};\"; $_pcap['rows'][$rowIndex]['cells'][] = array(", "if (false) { $_pcb = \"{$tdDataCss} background-color: {$bg};\"; $_pcap['rows'][$rowIndex]['cells'][] = array(")], ['P-pvCapture', 'P-pvTiles']),
    'ps-hl': ([('run', "'hl' => (strpos($cellStyle, $_pcb) === 0) ? substr($cellStyle, strlen($_pcb)) : ''); }", "'hl' => ''); }")], ['P-pvCaptureHl', 'P-pvEmailHl']),
    'ps-foot': ([('run', "if ($_pcap !== null) { if (!empty($_actG['noFooter'])) $_pcap['foot'] = null; $GLOBALS['penumbra_pivot_capture'] = $_pcap; }", "if ($_pcap !== null) { $_pcap['foot'] = null; $GLOBALS['penumbra_pivot_capture'] = $_pcap; }")], ['P-pvCapture', 'P-pvTiles']),
    'ps-same': ([('run', "        if ($_pcap !== null) $_pcap['foot']['label'] = $colTotalLabel;", "        if ($_pcap !== null) $html .= ' ';")], ['P-pvSame']),
    # the setup's big number / bar scale / parent pill / measures picked; no Grand Total tile
    'ps-big': ([('inc', "        if ($bm >= 0) { $bc = _pnb_pv_total($r, $bm);", "        if (false) { $bc = _pnb_pv_total($r, $bm);")], ['P-pvSetup']),
    'ps-bar': ([('inc', "    sort($scale);\n", "    $scale = array();\n")], ['P-pvSetup']),
    'ps-parent': ([('inc', "        if ($cfg['pill'] === 'parent' && $sub !== '') {", "        if (false) {")], ['P-pvParent']),
    'ps-fields': ([('inc', "            if ($only !== null && !in_array((int)$c['agg'], $only, true)) continue;\n", "")], ['P-pvSetup']),
    'ps-gtlast': ([('inc', "        $tiles[] = array('title' => $ft, 'sub' => '', 'pill' => null,", "        if (false) $tiles[] = array('title' => $ft, 'sub' => '', 'pill' => null,")], ['P-pvTiles']),
    # the email: the size saved / the budget's cut; the PDF's cap; the saved setup: open, the tiles the saver saw
    'ps-size': ([('inc', "    $sz = (is_array($cfg) && isset($GLOBALS['PENUMBRA_CARDS_MAIL_SIZE'][$cfg['size']])) ? $cfg['size'] : 'standard';", "    $sz = 'standard';")], ['P-pvEmailSize']),
    'ps-hid': ([('inc', "(_pnb_cm_hid(_pnb_pv_cssarr($fd['css'])) ? '&nbsp;' :", "(false ? '&nbsp;' :")], ['P-pvEmailHid']),   # (pvsched) mailhid's rule off on the tiles
    'ps-cut': ([('inc', '        if ($budget > 0 && $bytes + $add > $budget) { $cut = true; continue; }\n        $shown++; $row = $next; $rowHtml = $nextHtml;\n', '        $shown++; $row = $next; $rowHtml = $nextHtml;\n')], ['P-pvEmailCut', 'T-cut', 'T-sameWhenNothing']),   # (2026-11-29) re-anchored, cardsweep c139e02   # (2026-12-26, faultfix2) cardsweep: the tiles are counted a row at a time
    'ps-pdfcap': ([('inc', "        if ($n === $lim) break;", "        if (false) break;")], ['P-pvPdfCap']),
    'ps-open': ([('inc', "    if (!$c || empty($c['open'])) return null;\n    $saw =", "    if (!$c) return null;\n    $saw =")], ['P-pvCfg']),
    'ps-saw': ([('inc', "    $src = $saw ? $saw :", "    $src = false ? $saw :")], ['P-pvCfg']),
    # the runner's wiring: the body / the task's context / its reset / the saved setup per task; the browser's Save
    'ps-body': ([('run', "        $_tilesHere = penumbra_cards_pivot_tiles($data, $pivotSettings, $themeName, $formatRules, $rewriteRules);", "        $_tilesHere = null;")], ['S-pvWired']),
    'ps-ctx': ([('run', "                $GLOBALS['penumbra_cards_tiles_ctx'] = array('settings' =>", "                $GLOBALS['penumbra_cards_tiles_ctxX'] = array('settings' =>")], ['S-pvWired']),
    'ps-reset': ([('run', "            $GLOBALS['penumbra_cards_tiles_ctx'] = null;   // (pvsched) this task's pivot context", "            // (pvsched) this task's pivot context")], ['S-pvWired']),
    'ps-cfgline': ([('run', "    $GLOBALS['penumbra_cards_tiles'] = function_exists('penumbra_cards_tiles_cfg') ? penumbra_cards_tiles_cfg($state) : null;", "    $GLOBALS['penumbra_cards_tiles'] = null;")], ['S-pvWired']),
    'ps-saved': ([('cjs', "return { open: 1, tiles: tv }; }", "return { open: 1 }; }")], ['S-pvSaved']),
}

MUTANTS.update({
    # (mailhid) a hidden value drawn as before (the square) / every two-colour value blanked
    'm-hid': ([('inc', "                if (_pnb_cm_hid($c['css'])) return '&nbsp;';", "                if (false) return '&nbsp;';")], ['P-hidBlank']),
    'm-hideq': ([('inc', "return $c !== '' && $c === strtolower(", "return $c !== '' && '' !== strtolower(")], ['P-hidKept']),
    # (hidfix) the priority kept on the fill: it never equals its text
    'hf-imp': ([('inc', "    $css = array('color' => preg_replace(", "    $cssOff = array('color' => preg_replace(")], ['P-hidImp', 'P-hidImpFlat', 'P-pvEmailHidImp']),
    # (tilegap) the email skips a blank column again / lists it with no labels too / the PDF skips it
    'tg-mail': ([('inc', "            if ($fv === '' && $nol) continue;", "            if ($fv === '') continue;")], ['P-pvBlankCol']),
    'tg-nol': ([('inc', "            if ($fv === '' && $nol) continue;", "            if (false && $nol) continue;")], ['P-pvBlankColNoLabels']),
    'tg-pdf': ([('inc', "            // (tilegap) a column with no value keeps its row, blank,", "            if ($fv === '') continue; // (tilegap) a column with no value keeps its row, blank,")], ['P-pvPdfBlankCol']),
    # (pdfgaps) the drop records no context / a tile page prints a hidden value / the table's line logged under card pages
    'pg-drop': ([('run', "$GLOBALS['penumbra_cards_tiles_ctx'] = array('theme' => $themeName,", "$GLOBALS['penumbra_cards_tiles_ctxX'] = array('theme' => $themeName,")], ['S-pvDropCtx']),
    'pg-pdfhid': ([('inc', "(_pnb_cm_hid(_pnb_pv_cssarr($fd['css'])) ? '' : _pnb_cm_h($fv)) . '</td></tr>';", "(_pnb_cm_h($fv)) . '</td></tr>';")], ['P-pvPdfHid']),
    'pg-log': ([('pdf', "        if (function_exists('log_scheduler') && empty($options['card_pages'])) {", "        if (function_exists('log_scheduler')) {")], ['P-pdfLogTable']),
    # (2026-12-21, sumdec) the chips by the grouping's split again (tags off) / decoded twice / not decoded
    'sd-chips': ([('inc', "foreach (_pnb_cm_chip_pieces($id, $raw) as $p) {", "foreach (penumbra_group_delim_pieces($id, $raw) as $p) {")], ['P-chipsText']),
    'sd-chipsonce': ([('inc', "    $s = html_entity_decode((string)$raw, ENT_QUOTES, 'UTF-8');\n    if ($id === 'dnl')",
                      "    $s = html_entity_decode(html_entity_decode((string)$raw, ENT_QUOTES, 'UTF-8'), ENT_QUOTES, 'UTF-8');\n    if ($id === 'dnl')")], ['P-chipsOnce']),
    'sd-chipsraw': ([('inc', "    $s = html_entity_decode((string)$raw, ENT_QUOTES, 'UTF-8');\n    if ($id === 'dnl')", "    $s = (string)$raw;\n    if ($id === 'dnl')")], ['P-chipsText', 'P-chipsOnce']),
})

# (emailtwo, 2026-12-06) a report's own <style> on its scheduled tiles (test_tilestyle.php; these run that test alone)
MUTANTS.update({
    # the style: what is picked out of the Custom Code and the subtitle
    'ts-comment': ([('inc', "        $t = (string)preg_replace('#/\\*.*?\\*/#s', '', $t);", "        // off")], ['T-style']),
    'ts-slashes': ([('inc', "return isset($m[1]) ? $m[1] : ''; }, $t);", "return $m[0]; }, $t);")], ['T-style']),
    'ts-quotes': ([('inc', "return isset($m[1]) ? $m[1] : ''; }, $t);", "return ''; }, $t);")], ['T-style']),
    'ts-print': ([('inc', "foreach ($m[2] as $i => $css) if (!preg_match(", "foreach ($m[2] as $i => $css) if (true || !preg_match(")], ['T-style']),
    'ts-subtitle': ([('inc', "foreach (array('reportSnippet', 'reportSubtitle') as $k) {", "foreach (array('reportSnippet') as $k) {")], ['T-style']),
    'ts-long': ([('inc', "strlen($out) <= 200000) ? $out : '';", "true) ? $out : '';")], ['T-style']),
    'ts-cfg': ([('inc', "    if ($css !== '') $o['style'] = $css;", "    $o['style'] = $css;")], ['T-cfg']),
    # the question: data in it / an empty cell not empty / the report's style under the app's / no size / the theme's name as it came
    'ts-data': ([('inc', "    $x = function ($s) { return (string)$s !== '' ? 'x' : ''; };", "    $x = function ($s) { return _pnb_cm_h($s); };")], ['T-askNoData']),
    'ts-empty': ([('inc', "    $x = function ($s) { return (string)$s !== '' ? 'x' : ''; };", "    $x = function ($s) { return 'x'; };")], ['T-askMarkup', 'T-asBrowser']),
    'ts-sheets': ([('inc', "'<style>' . $sheet . '</style><style>' . str_replace('</', '<\\\\/', $cfg['style']) . '</style></head>", "'<style>' . str_replace('</', '<\\\\/', $cfg['style']) . '</style><style>' . $sheet . '</style></head>")], ['T-askSheets']),
    'ts-ends': ([('inc', "str_replace('</', '<\\\\/', $cfg['style'])", "$cfg['style']")], ['T-askStyleEnds']),
    'ts-size': ([('inc', "array('compact', 'large', 'xl'), true) ? ' is-' . $cfg['size'] : '';", "array('compact', 'large', 'xl'), true) ? '' : '';")], ['T-askMarkup', 'T-asBrowser']),
    'ts-theme': ([('inc', "    $th = preg_match('/^theme-[a-z0-9-]+$/', (string)$themeName) ? (string)$themeName : 'theme-default';", "    $th = (string)$themeName;")], ['T-askTheme']),
    'ts-wait': ([('inc', "defined('PENUMBRA_VIS_TIMEOUT_SEC') ? PENUMBRA_VIS_TIMEOUT_SEC : 75);", "45);")], ['T-askArgs']),
    'ts-csp': ([('inc', "default-src \\'none\\'; ", "")], ['T-askSheets']),
    # the answer: hidden read as anything else / a part inside a hidden box / the text around a value
    'ts-none': ([('inc', "return !e || getComputedStyle(e).display === 'none' ? 1 : 0; }", "return !e || getComputedStyle(e).visibility === 'hidden' ? 1 : 0; }")], ['T-asBrowser']),
    'ts-inside': ([('inc', "e && e !== t; e = e.parentElement) if (none(e)) return 1; return 0; }", "e && e !== t; e = null) if (none(e)) return 1; return 0; }")], ['T-asBrowser']),
    'ts-words': ([('inc', "return m ? m[1].replace(/\\\\(.)/g, '$1') : ''; }", "return m ? m[1] : ''; }")], ['T-asBrowser']),
    'ts-utf': ([('inc', "btoa(unescape(encodeURIComponent(JSON.stringify(out))))", "btoa(JSON.stringify(out).replace(/[^ -~]/g, '?'))")], ['T-asBrowser']),
    # the browser's own email drifts away from it
    'ts-drift': ([('cjs', "var more = nol && !nl && lines.length;", "var more = nol && !nl && lines.length > 1;")], ['T-asBrowser']),
    'ts-drift2': ([('cjs', "if (trimmed) ts.forEach(function (c) { most = Math.max(most, c.lines.length); });", "")], ['T-asBrowser']),
    # the failures: no rest / an answer for other tiles, other lines / the caps / a huge pivot / no card sheet
    'ts-rest': ([('inc', "        if ($rest) $GLOBALS['penumbra_cards_seen_rest'] = time() + $rest;", "        //")], ['T-fail']),
    'ts-alive': ([('inc', "    if (!penumbra_render_worker_alive()) return $no(", "    if (false) return $no(")], ['T-fail']),
    'ts-other': ([('inc', "    $fits = is_array($got) && count($got) === count($tiles);", "    $fits = is_array($got);")], ['T-fail']),
    'ts-otherlines': ([('inc', "|| count($got[$i][7]) !== count($t['fields'])) { $fits = false;", ") { $fits = false;")], ['T-fail']),
    'ts-cap': ([('inc', "        if (defined($c) && isset($GLOBALS[$g]) && $GLOBALS[$g] >= constant($c)) return", "        if (false) return")], ['T-cap']),
    'ts-count': ([('inc', "$GLOBALS[$g] = (isset($GLOBALS[$g]) ? $GLOBALS[$g] : 0) + 1;", "$GLOBALS[$g] = 0;")], ['T-capCounted']),
    'ts-many': ([('inc', "    if ($n > PENUMBRA_TILES_MAX_LINES) return", "    if (false) return")], ['T-tooMany']),
    'ts-nosheet': ([('inc', "    if ($sheet === false || !function_exists(", "    if (!function_exists(")], ['T-noSheet']),
    # asked once / a bound on what is kept
    'ts-once': ([('inc', "    if (isset($GLOBALS['penumbra_cards_seen_memo'][$key])) return $GLOBALS['penumbra_cards_seen_memo'][$key];", "    //")], ['T-once']),
    'ts-onceall': ([('inc', "    $key = md5($page);", "    $key = 'x';")], ['T-once']),
    'ts-bound': ([('inc', "    while (count($GLOBALS['penumbra_cards_seen_memo']) >= 12) array_shift($GLOBALS['penumbra_cards_seen_memo']);", "    //")], ['T-onceBound']),
    # the mail: each thing the answer says, not done
    'ts-line': ([('inc', "            if ($f[1] || ($fv === '' && $f[0])) { $trimmed = true; continue; }", "            //")], ['T-lineHidden', 'T-asBrowser']),
    'ts-join': ([('inc', "            $more = $f[0] && !$nol && $fl;", "            $more = false;")], ['T-lineJoined', 'T-asBrowser']),
    'ts-first': ([('inc', "_pnb_cm_h($f[0] ? '' : $fd['label'])", "_pnb_cm_h($fd['label'])")], ['T-lineJoined']),
    'ts-around': ([('inc', "_pnb_cm_h($fv !== '' ? $f[2] . $fv . $f[3] : $fv)", "_pnb_cm_h($fv)")], ['T-lineJoined', 'T-asBrowser']),
    'ts-aroundblank': ([('inc', "_pnb_cm_h($fv !== '' ? $f[2] . $fv . $f[3] : $fv)", "_pnb_cm_h($f[2] . $fv . $f[3])")], ['T-lineBlank']),
    'ts-aroundraw': ([('inc', "_pnb_cm_h($fv !== '' ? $f[2] . $fv . $f[3] : $fv)", "$f[2] . _pnb_cm_h($fv) . $f[3]")], ['T-aroundText']),
    'ts-fill': ([('inc', "            for ($n = count($c['lines']); $n < $most; $n++)", "            for ($n = 0; $n < 0; $n++)")], ['T-lineHidden', 'T-asBrowser']),
    'ts-fillall': ([('inc', "        if ($trimmed) foreach ($ts as $c) $most", "        foreach ($ts as $c) $most")], ['T-asBrowser']),
    'ts-nolabels': ([('inc', "            $more = $f[0] && !$nol && $fl;", "            $more = $f[0] && $fl;")], ['T-lineNoLabels']),
    'ts-tile': ([('inc', "        if ($s[0]) continue;\n        $total++;", "        $total++;\n        if ($s[0]) continue;")], ['T-tileHidden', 'T-cut']),
    'ts-sub': ([('inc', "        if ($t['sub'] !== '' && !$s[1])", "        if ($t['sub'] !== '')")], ['T-topParts']),
    'ts-pill': ([('inc', "        if ($t['pill'] && !$s[2]) {", "        if ($t['pill']) {")], ['T-topParts']),
    'ts-big': ([('inc', "        $bt = ($t['big'] && !$s[3]) ?", "        $bt = $t['big'] ?")], ['T-topParts']),
    'ts-biglabel': ([('inc', "($t['big']['label'] !== '' && !$s[4] ?", "($t['big']['label'] !== '' ?")], ['T-topParts']),
    'ts-bar': ([('inc', "        if ($t['bar'] && !$compact && !$s[5]) {", "        if ($t['bar'] && !$compact) {")], ['T-topParts']),
    'ts-fields': ([('inc', "        $fds = $s[6] ? array() : $t['fields'];", "        $fds = $t['fields'];")], ['T-topParts']),
    'ts-barwords': ([('inc', "if (!isset($s[7][$fi]) || (!$s[7][$fi][0] && !$s[7][$fi][1])) $lines[]", "$lines[]")], ['T-barWords']),
    'ts-barbig': ([('inc', "!($bt !== '' && $bt === $t['bar']['text'])", "!($t['big'] && _pnb_pv_txt($t['big']['html']) === $t['bar']['text'])")], ['T-barWords']),
    'ts-cut': ([('inc', "        if (count($row) === $per) { $bytes += $add;", "        if (count($row) === $per) {")], ['T-cut']),
})

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
root = APP if control else (stage_dir or APP)
def pick(rel):
    p = os.path.join(root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
cand = {'inc': pick('penumbra_cards_email.php'), 'run': pick('schedule_runner.php'), 'cjs': pick(os.path.join('js', 'penumbra_cards.js'))}
cand['pdf'] = pick(os.path.join('plugins', 'pdf_generator.php'))   # (cpdf) the PDF plugin under test (its cards mode)
TCPDF = os.path.join(APP, 'plugins', 'lib', 'tcpdf', 'tcpdf.php')   # (cpdf) live's TCPDF behind it
THM = os.path.join(APP, 'themes_config.php'); SRCH = os.path.join(APP, 'penumbra_search.php')
cand['sheet'] = pick(os.path.join('css', 'penumbra_cards.css')); CLIENT = pick('penumbra_render_client.php')   # (emailtwo)
EDGE = next((p for p in (os.environ.get('PNB_EDGE', ''), r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if p and os.path.exists(p)), '')
MAINCSS = pick(os.path.join('css', 'main.css'))   # (2026-11-29) for the mirror: see run_pvtiles

def lines_of(out, none):
    res = []
    for line in (out.stdout or '').splitlines():
        m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
        if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
    return res or [(none, False, ((out.stdout or '') + (out.stderr or ''))[-600:])]

def run_test(paths, styles_only=False):
    if styles_only: return run_pvtiles(paths, True)   # (emailtwo) its breakages need that one test
    # (cpdf) TCPDF on PHP 8 reads curl's constants: the extension loaded for the render (production's php82 has it)
    out = subprocess.run([PHP, '-n', '-d', 'extension_dir=' + os.path.dirname(PHP).replace(chr(92), '/') + '/ext', '-d', 'extension=curl', os.path.join(HERE, 'test_csched.php'), paths['inc'], paths['run'], THM, SRCH, paths['cjs'], paths['pdf'], TCPDF], capture_output=True, text=True, encoding='utf-8', errors='replace')
    res = []
    for line in (out.stdout or '').splitlines():
        m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
        if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
    if not res: res.append(('F-run', False, ((out.stdout or '') + (out.stderr or ''))[-600:]))
    res += run_pvtiles(paths)   # (pvsched) a pivot's tiles: the candidate runner's mirror + the include
    return res

# (pvsched) test_pvtiles.php over a MIRROR of the candidate runner (its functions alone: pivotparity's extractor, never the
# runner itself - Oracle, mail), in its own PHP (its stand-ins are not test_csched.php's)
EXTRACT = os.path.join(os.path.dirname(HERE), 'pivotparity', 'extract_mirror.php')
if not os.path.exists(EXTRACT): EXTRACT = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\pivotparity\extract_mirror.php'   # (a kit's copy of the suite)
def run_pvtiles(paths, styles_only=False):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_pvt_'))
    try:
        os.makedirs(os.path.join(d, 'log'), exist_ok=True)   # the mirror's log_scheduler writes beside itself
        # (2026-11-29) themesync 64a9474 (2026-11-27): penumbra_main_css_theme_vars() reads dirname(__FILE__)/css/main.css, which
        # the runner finds beside itself on the server. The mirror in %TEMP% had none: its @ hid the miss from PHP but not from
        # test_pvtiles' handler (P-pvNoWarnings). The mirror gets the candidate's css/main.css, as the runner has it.
        if os.path.exists(MAINCSS):
            os.makedirs(os.path.join(d, 'css'), exist_ok=True); shutil.copyfile(MAINCSS, os.path.join(d, 'css', 'main.css'))
        mir = os.path.join(d, 'mirror.php')
        e = subprocess.run([PHP, '-n', EXTRACT, paths['run'], mir], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if not os.path.exists(mir): return [('F-pvmirror', False, ((e.stdout or '') + (e.stderr or ''))[-400:])]
        # (emailtwo) test_tilestyle.php: the include reads the card sheet beside itself, so it stands in a folder of its own with it
        app = os.path.join(d, 'app'); os.makedirs(os.path.join(app, 'css')); os.makedirs(os.path.join(d, 'w'))
        shutil.copyfile(paths['inc'], os.path.join(app, 'penumbra_cards_email.php')); shutil.copyfile(paths['sheet'], os.path.join(app, 'css', 'penumbra_cards.css'))
        styles = lines_of(subprocess.run([PHP, '-n', os.path.join(HERE, 'test_tilestyle.php'), mir, os.path.join(app, 'penumbra_cards_email.php'), THM, SRCH, paths['cjs'], CLIENT, EDGE, os.path.join(d, 'w').replace(chr(92), '/')],
                                         capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900), 'F-tsrun')
        if styles_only: return styles
        out = subprocess.run([PHP, '-n', '-d', 'extension_dir=' + os.path.dirname(PHP).replace(chr(92), '/') + '/ext', '-d', 'extension=curl', os.path.join(HERE, 'test_pvtiles.php'),
                              mir, paths['inc'], THM, SRCH, paths['run'], paths['pdf'], TCPDF, paths['cjs']], capture_output=True, text=True, encoding='utf-8', errors='replace')
        res = []
        for line in (out.stdout or '').splitlines():
            m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
            if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
        if not res: res.append(('F-pvrun', False, ((out.stdout or '') + (out.stderr or ''))[-600:]))
        return res + styles
    finally:
        pnbserve.end(d)

def mutated(name):
    d = tempfile.mkdtemp(prefix='pnb_csched_')
    paths = {}
    for k, p in cand.items():
        dst = os.path.join(d, k + os.path.splitext(p)[1]); shutil.copyfile(p, dst); paths[k] = dst
    for f, old, new in MUTANTS[name][0]:
        t = open(paths[f], 'rb').read().decode('utf-8', 'surrogateescape')
        o = old.replace('\n', '\r\n') if (f == 'run' and '\r\n' in t) else old
        n = new.replace('\n', '\r\n') if (f == 'run' and '\r\n' in t) else new
        if t.count(o) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t.count(o), old[:80]))
        open(paths[f], 'wb').write(t.replace(o, n).encode('utf-8', 'surrogateescape'))
    return d, paths

print('candidate: %s' % cand)
if all_mutants or one_mutant:
    okc = bad = 0
    for m in ([x for x in MUTANTS if x == one_mutant or (one_mutant.endswith('*') and x.startswith(one_mutant[:-1]))] if one_mutant else list(MUTANTS)):   # (emailtwo) --mutant ts-* : a family
        d, paths = mutated(m)
        try: res = run_test(paths, m.startswith('ts-'))
        finally: shutil.rmtree(d, ignore_errors=True)
        red = [a for a, p, _ in res if not p]
        must = MUTANTS[m][1]
        good = not [x for x in must if x not in red]
        okc += good; bad += (not good)
        print('  %s  mutant %-12s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
    print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
    print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
else:
    res = run_test(cand)
    p = f = 0; failed = []
    for a, passed, d in res:
        print('  %s  %-26s %s' % ('PASS' if passed else 'FAIL', a, d[:300]))
        if passed: p += 1
        else: f += 1; failed.append(a)
    print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
    if control:
        seen = {a for a, _, _ in res}
        new_green = sorted(a for a, passed, _ in res if passed and a in NEW)
        old_red = sorted(a for a, passed, _ in res if not passed and a not in NEW and a not in EITHER)
        unseen = sorted(NEW - seen)
        print('CONTROL: new checks green on live (unexpected): %s' % (' '.join(new_green) or 'none'))
        print('CONTROL: old checks red on live (unexpected): %s' % (' '.join(old_red) or 'none'))
        print('CONTROL: new checks not seen: %s' % (' '.join(unseen) or 'none'))
        print('RESULT: GREEN' if not new_green and not old_red and not unseen else 'RESULT: RED')
    else:
        print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
