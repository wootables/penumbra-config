# The planted breaks of this suite: name: (file, its text, the text instead, where it is tried, the checks that must turn red).
#   PAGE: the page's scripts and manage_journal.php behind a page (run.py --mutants), tried in scenarios
#   SRV:  the server's files (server.py --mutants), tried in parts; a check is named by how it begins
#   py -3 mutants.py <the app>     does each text stand in its file exactly once?
import os, re, sys
M, CARDS, JRN, MENU, PAL = 'js/main.js', 'js/penumbra_cards.js', 'js/penumbra_journal.js', 'js/penumbra_colmenu.js', 'js/penumbra_palette.js'
MJ, JE, SRCH, RUN = 'manage_journal.php', 'journal_export.php', 'penumbra_search.php', 'schedule_runner.php'
MARK = re.compile(r'"(?:gone|unread)":\{[^{}]*\}')   # a mark of the reader's own, not in any answer: true became "notes"
PAGE = {
    # the columns and their notes
    'one-column': (M, "c.shown = c.all.filter(function (x) { return !x.off; });", "c.shown = c.all.filter(function (x) { return !x.off; }).slice(0, 1);", ['cells'], ['C-heads', 'C-rows']),
    'gone-shown': (M, "c.shown = c.all.filter(function (x) { return !x.off; });", "c.shown = c.all;", ['cells'], ['C-heads']),
    'asks-first': (M, " + '&note_cols=1'   // (ncols)", "   // (ncols)", ['cells'], ['C-asked', 'C-rows']),
    'cell-key': (M, "var nk = noteKeyOf(rowKey, nCols[nj].key), nwk = nWho[nj];", "var nk = rowKey, nwk = nWho[nj];", ['cells'], ['C-rows']),
    'say-never': (M, "function notesSay(ck) { var c = notesColBy(ck); return (c &&", "function notesSay(ck) { var c = notesColBy(ck); return (c && false &&", ['cells', 'menus'], ['C-says', 'M-row']),
    'say-always': (M, "(c.label.toUpperCase() !== 'NOTES' || notesCols().some(function (x) { return x !== c; }))) ? ' (' + c.label + ')' : ''; }", "true) ? ' (' + c.label + ')' : ''; }", ['one'], ['L-says', 'L-menu']),
    'card-name': (M, "nName = nCol ? nCol.label : 'Notes';", "nName = 'Notes';", ['write', 'drafts'], ['W-card', 'D-other']),
    'draft-row': (M, "function pvDraftKey(kind, key) { return String(jReportId()) + '\\u0001' + kind + '\\u0001' + key; }", "function pvDraftKey(kind, key) { return String(jReportId()) + '\\u0001' + kind + '\\u0001' + noteKeyRow(key); }", ['drafts'], ['D-first']),
    'type-first': (M, "function sharedOn(nk) { return !!(notesColBy(noteKeyCol(nk)) || {}).shared; }", "function sharedOn(nk) { return !!(notesColBy('') || {}).shared; }", ['shared', 'private'], ['S-card', 'P-box']),
    # looking for them, sorting, grouping
    'words-first': (M, "return notesCols().map(function (c) { return window.Penumbra.journalRowNotesSearchText(rowMap, c.key); }).filter(Boolean);", "return [window.Penumbra.journalRowNotesSearchText(rowMap)].filter(Boolean);", ['filter'], ['F-word-shared', 'F-word-second']),
    'text-first': (M, "            rk = noteKeyOf(rk, nc.key);\n", "", ['filter'], ['F-col']),
    'count-first': (M, "                    rk = noteKeyOf(rk, c.ck);   // (ncols)\n", "", ['filter'], ['F-count']),
    'no-old-names': (M, "                    c.old.forEach(function (o) {\n                        noteNames(", "                    [].forEach(function (o) {\n                        noteNames(", ['filter', 'rules'], ['F-old', 'H-lit']),
    'who-first': (M, "value: whoText(notesWhoMeta(noteKeyOf(rk, c.ck)), c.kind) };   // (whowhen)", "value: whoText(notesWhoMeta(rk), c.kind) };   // (whowhen)", ['filter'], ['F-who']),
    'band-first': (M, "whoText(notesWhoMeta(noteKeyOf(rowKeyFromMap(rowMap), ck)), kind)) || '[Blank]';", "whoText(notesWhoMeta(rowKeyFromMap(rowMap)), kind)) || '[Blank]';", ['group'], ['G-band-after']),
    # going out, being saved, being opened
    'out-all': (M, "return !!c && !(ck === null && !el) && !c.off && c.out;", "return !!c && !(ck === null && !el) && !c.off;", ['copy'], ['X-names', 'X-internal']),
    'out-first': (M, "return !!c && !(ck === null && !el) && !c.off && c.out;", "return !!c && !(ck === null && !el) && !c.off && notesCols()[0].out;", ['copy'], ['X-second-only']),
    'save-one': (M, "if (_pnbNotesMore.length) viewOptions.journalNotesMore = _pnbNotesMore;", "", ['box'], ['U-saved', 'U-again']),
    'save-first-on': (M, "if (window._penumbraJournalRowNotes && window._penumbraJournalNotesFirstOff) viewOptions.journalNotesFirstOff = true;", "", ['box'], ['U-saved']),
    'open-one': (M, "window._penumbraJournalNotesMore = penumbraCleanNotesMore(_jvo.journalNotesMore);", "window._penumbraJournalNotesMore = [];", ['cells'], ['C-heads']),
    'five': (M, "PENUMBRA_NOTES_MAX = 4", "PENUMBRA_NOTES_MAX = 5", ['twin'], ['Y-columns']),
    'who-words': (M, "by: 'Last note by', on: 'Last note on'", "by: 'Notes last by', on: 'Notes last on'", ['twin', 'one'], ['Y-names', 'L-heads']),
    # what is done to a row
    'bulk-first': (M, "noteCol = (notesCols()[0] || {}).key || '';", "noteCol = '';", ['bulk'], ['B-off']),
    'jump-first': (M, "var $btn = $target.find('td[data-column=\"' + notesColId(noteKeyCol(rowKey)) + '\"] .journal-notes-btn').first();", "var $btn = $target.find('td[data-column=\"' + NOTES_COL + '\"] .journal-notes-btn').first();", ['jump'], ['J-card']),
    'jump-silent': (M, "            if (gone) show_text(", "            if (false) show_text(", ['jump'], ['J-gone']),
    'narrow-all': (M, "if (!one && (pv.closest('td') || pv).getAttribute('data-column') !== cid) continue;", "", ['narrow'], ['Y-narrow']),
    'menu-own': (MENU, "nbs = nbs.filter(function (b) { return ownCell && ownCell.contains(b); }).concat(nbs.filter(function (b) { return !(ownCell && ownCell.contains(b)); }));", "", ['menus'], ['M-own-first']),
    'menu-filter': (MENU, "label: x[1] + say, checked: now === x[0]", "label: x[1], checked: now === x[0]", ['fmenu'], ['E-with-item', 'E-head']),
    'cards-one': (CARDS, "        notesOn = notesShown.length > 0;", "        notesShown = notesShown.slice(0, 1); notesOn = notesShown.length > 0;", ['cards'], ['K-blocks']),
    'cards-panel': (CARDS, "if (nk == null || ps[i].getAttribute('data-pvn-key') === nk) return ps[i];", "return ps[i];", ['cards'], ['K-opens', 'K-post']),
    'window-name': (JRN, "if (!c) return ck ? 'a Notes column that was taken off' : '';", "return '';", ['window'], ['N-tags']),
    'lock-any': (JRN, " && !inSharedNotes(n));   // (locknote)", ");   // (locknote)", ['lock'], ['LK-offers-second', 'LK-offers-first']),
    'lock-first': (JRN, "function inSharedNotes(n) {\n        var ck = String(n.NOTE_COL || '');", "function inSharedNotes(n) {\n        var ck = '';", ['lock'], ['LK-offers-second', 'LK-offers-first']),
    'lock-scope': (JRN, "return String(n.SCOPE || '') === 'row' && !!P.journalNotesCols &&", "return !!P.journalNotesCols &&", ['lock'], ['LK-offers-first']),
    'lock-gone': (JRN, "P.journalNotesCols().some(function (c) { return c.key === ck && c.shared; })", "P.journalNotesCols(true).some(function (c) { return c.key === ck && c.shared; })", ['lock'], ['LK-offers-second', 'LK-offers-off']),
    'files-pick': (JRN, "            faCol(it, this.value);\n", "", ['files'], ['A-post']),
    'actions-cell': (PAL, "if (cell.td.classList.contains('journal-notes-col')) { its = its.slice(0, 1); }", "", ['actions'], ['T-cell']),
    # the first reader's cases
    'draft-name': (M, "function pvDraftKey(kind, key) { return String(jReportId()) + '\\u0001' + kind + '\\u0001' + key; }", "function pvDraftKey(kind, key) { return String(jReportId()) + '\\u0001' + kind + '\\u0001' + key + noteKeySay(kind, key); }", ['gone'], ['V-draft-back']),
    'narrow-watch': (M, "row.querySelectorAll(':scope > th[data-column^=\"' + NOTES_COL + '\"]')", "row.querySelectorAll(':scope > th[data-column=\"' + NOTES_COL + '\"]')", ['second'], ['Y2-narrow']),
    'foot-mail': (M, "                                if (penumbraNotesColSkipped(this)) return false; // keep tfoot aligned with head/body\n", "", ['lines'], ['Y3-html-grouped', 'Y3-wysiwyg-grouped']),
    'foot-flat': (M, "                        $srcTr.find('td').filter(function () {\n                            if (penumbraNotesColSkipped(this)) return false; // notes column excluded from exports (unless the report includes notes: 2026-10-14)\n", "                        $srcTr.find('td').filter(function () {\n", ['lines'], ['Y3-html-flat', 'Y3-wysiwyg-flat']),
    'sheet-flat': (M, "                if (penumbraNotesColSkipped(this)) return; // notes column excluded from exports (unless the report includes notes: 2026-10-14)\n                const rawTxt", "                const rawTxt", ['lines'], ['Y3-xlsx-flat']),
    'sheet-groups': (M, "                if (penumbraNotesColSkipped(this)) return; // notes column excluded from exports (parity with the flat branch)\n", "", ['lines'], ['Y3-xlsx-grouped']),
    'list-first': ('js/penumbra_repository.js', "return c.key === (nm[2] || '').toLowerCase();", "return c.key === '';", ['list'], ['V2-names', 'V2-off']),
    'list-off': ('js/penumbra_repository.js', "var nc = notesColsOf(vo, true).filter(", "var nc = notesColsOf(vo).filter(", ['list'], ['V2-off']),
    # manage_journal.php behind the page
    'door': (MJ, "if ($scope === 'row') list($row_key, $note_col) = journalNoteKeySplit($row_key);   // (ncols) a note key", "// a note key", ['write'], ['W-post', 'W-reply']),
    'insert': (MJ, "if ($scope === 'row') $insertCols += journalNoteColSet($note_col);", "", ['write', 'shared'], ['W-post', 'S-save']),
    'listed': (MJ, "$rk = journalNoteKey($rk, $r['NOTE_COL']);", "", ['cells'], ['C-rows']),
    'refusal': (MJ, "if ($nr !== null) { echo json_encode(array('status' => 'error', 'code' => 'note_col', 'message' => $nr)); exit; }", "", ['refused'], ['R-said']),
    'one-row': (MJ, "if ($kind === 'row' && $rows) $rows = array_values(array_filter(journalNotesOwnCol($rows), function ($r) use ($note_col) { return journalNoteColOf($r) === $note_col; }));", "", ['write'], ['W-first']),
    'reply': (MJ, "$note_col     = ($scope === 'row') ? journalNoteColOf($prow) : '';", "$note_col     = '';", ['write', 'window'], ['W-reply', 'N-reply']),
    'before': (JE, "        if (!journalHasNoteColColumn()) return array('', array());\n", "", ['nocol'], ['Q-shared']),
}
SRV = {
    'max': (JE, "$n >= JOURNAL_NOTES_COLS_MAX", "$n > JOURNAL_NOTES_COLS_MAX", ['resolver'], []),
    'gone': (JE, "return $all ? $cols : array_values(array_filter($cols, function ($c) { return !$c['off']; }));", "return $cols;", ['resolver', 'send'], []),
    'apart': (JE, "$byCol[isset($n['ID'], $colOf[(string)$n['ID']]) ? $colOf[(string)$n['ID']] : journalNoteColOf($n)][$rk][] = $n;", "$byCol[''][$rk][] = $n;", ['resolver', 'send', 'outs'], []),
    'reply-own': (JE, "if ($p !== '' && $p !== '0' && isset($n['ID'], $own[$p])) $out[(string)$n['ID']] = $own[$p];", "", ['resolver', 'server_cols'], []),
    'out': (JE, "'name' => $nc['out'] ? $ncName : null, 'search' => $ncName", "'name' => $ncName, 'search' => $ncName", ['send', 'outs'], []),
    'type': (JE, "journalNoteCellSafe($nc['shared'] ? journalSharedNoteText($list) : journalNotesFlatten($list))", "journalNoteCellSafe(journalNotesFlatten($list))", ['resolver', 'outs'], []),
    'old': (JE, "foreach (array_merge(array($nc['label']), $nc['old']) as $nl) {", "foreach (array($nc['label']) as $nl) {", ['send'], []),
    'signed-out': (JE, "foreach (journalResolverNotesCols($resolver) as $nc) { if ((string)$nc['name'] !== '') $out[] = $nc; }", "foreach (journalResolverNotesCols($resolver) as $nc) { $out[] = $nc; }", ['resolver', 'outs'], []),
    'ask': (JE, "            $has = null;\n            $askAgainAt = time() + 10;\n            $m = 'journal Notes-column check failed: '", "            $has = false;\n            $askAgainAt = time() + 10;\n            $m = 'journal Notes-column check failed: '", ['resolver2-err', 'resolver2-errno'], []),
    'tail': (JE, "return preg_match(JOURNAL_NOTE_COL_RE, $col) ? array((string)substr($key, 0, $at), $col) : array($key, '');", "return array((string)substr($key, 0, $at), $col);", ['resolver', 'server_cols'], []),
    'refuse': (JE, "if (!preg_match(JOURNAL_NOTE_COL_RE, (string)$nc)) return 'That Notes column is not part of this report.';", "", ['server_cols'], []),
    'refuse-off': (JE, "foreach ($cols as $c) { if ($c['key'] === (string)$nc) { if (!$c['off']) return null; $was = $c['label']; } }", "foreach ($cols as $c) { if ($c['key'] === (string)$nc) return null; }", ['server_cols'], []),
    'shared-off': (JE, "foreach ((array)journalNotesColsOf($report) as $c) { if ($c['key'] === (string)$nc) return $c['shared'] && !$c['off']; }", "foreach ((array)journalNotesColsOf($report) as $c) { if ($c['key'] === (string)$nc) return $c['shared']; }", ['server_cols'], []),
    'say': (JE, "return ($others === 0 && strtoupper($own['label']) === 'NOTES') ? '' : $own['label'];", "return $own['label'];", ['server_cols'], []),
    'where': (JE, "return ((string)$nc === '') ? array(' AND NOTE_COL IS NULL', array()) : array(' AND NOTE_COL = :ncol', array(':ncol' => (string)$nc));", "return array('', array());", ['server_cols'], []),
    'door': (MJ, "if ($scope === 'row') list($row_key, $note_col) = journalNoteKeySplit($row_key);   // (ncols) a note key", "// a note key", ['server_cols'], []),
    'insert': (MJ, "if ($scope === 'row') $insertCols += journalNoteColSet($note_col);", "", ['server_cols'], []),
    'copy': (MJ, "    $c += journalNoteColSet(journalNoteColOf($note));", "", ['server_cols'], []),
    'edit-first': (MJ, "$note_col = ($scope === 'row') ? journalNoteColOf($note) : '';", "$note_col = '';", ['server_cols'], []),
    'before': (MJ, "                if (!$allCols) continue;\n", "", ['server_cols'], []),
    'words-one': (SRCH, "foreach (_search_notes_col() ?: array() as $n => $count) {", "foreach (array_slice(_search_notes_col() ?: array(), 0, 1, true) as $n => $count) {", ['send'], []),
    'named-first': (SRCH, "$matched = _search_notes_condition($part, $rowUpper, $row, $columns, $upperCol);", "$matched = _search_notes_condition($part, $rowUpper, $row, $columns, array_keys($_snc)[0]);", ['send'], []),
    'inner-name': (SRCH, "if ($notesSearch !== null) $aliasCols = _search_notes_alias($toggleResolver) + $aliasCols;", "", ['send'], []),
    'rule-count': (RUN, "$of = $kind === 'notes' ? _custcond_cells($c, $c->count[$name]) : $cells;", "$of = $cells;", ['send'], []),
    'lines': (RUN, "foreach ((array)$set as $n) { if ((string)$n !== '') $c[strtoupper((string)$n)] = true; }", "foreach (array_slice((array)$set, 0, 1) as $n) { if ((string)$n !== '') $c[strtoupper((string)$n)] = true; }", ['send', 'outs'], []),
    'order': (RUN, "foreach ($who as $nw) { if ($nw['key'] === journalNotesWhoKey($nc['key'])) $add($nw['name']); }", "", ['send'], ['O-screen-order']),
    'rules-name': (RUN, "$map[strtoupper(journalNotesSentinel($nc['key']))] = (string)$nc['name'];", "$map[strtoupper(journalNotesSentinel(''))] = (string)$nc['name'];", ['send'], []),
    'card-one': ('penumbra_cards_email.php', "foreach ($notes as $nn) if (_pnb_cm_text($C($nn)['raw']) !== '')", "foreach (array_slice($notes, 0, 1) as $nn) if (_pnb_cm_text($C($nn)['raw']) !== '')", ['outs'], []),
    'card-pdf-one': ('penumbra_cards_email.php', "            foreach ($notes as $nn) {\n                if (_pnb_cm_text($raw($row, $nn)) === '') continue;", "            foreach (array_slice($notes, 0, 1) as $nn) {\n                if (_pnb_cm_text($raw($row, $nn)) === '') continue;", ['outs'], []),
    'template': ('penumbra_template.php', "if ((string)$tplNc['name'] !== '' || (string)$tplNc['search'] === '') continue;", "continue;", ['outs'], []),
    'api-names': ('penumbra_api.php', "foreach ($ncAll as $nc) { if ($nc['key'] === (isset($nm[1]) ? strtolower($nm[1]) : '')) $of = $nc['label']; }", "", ['outs'], []),
    'api-state': ('index.php', "foreach (is_array($pnbDecMore) ? $pnbDecMore : array() as $pnbDecN => $pnbDecCol) { if (is_array($pnbDecCol)) unset($pnbDecState['viewOptions']['journalNotesMore'][$pnbDecN]['export']); }", "", ['outs'], []),
    'restore-said': ('restore_server_report.php', "if (isset($pnbNcNew[$pnbNcKey])) continue;", "continue;", ['restore'], []),
    'restore-back': ('restore_server_report.php', "if ($pnbNcKey === '' || isset($pnbNcThere[$pnbNcKey])) $pnbTrkBack[] = $pnbNcSay;", "", ['restore'], []),
    'restore-task': ('restore_server_report.php', "foreach (function_exists('journalNotesColumns') ? journalNotesColumns($pnbVoNew) : array() as $pnbNc) {", "foreach (array() as $pnbNc) {", ['restore'], []),
    'band-inner': (RUN, "if ($jNotes !== null) $jAlias = _search_notes_alias($jtRes) + $jAlias;", "", ['send'], ['S-menu-one-band']),   # (db_restore_job.php's: dbrestore\mutants.php)
    'zero-search': (JE, "!isset($resolver['notesSearch']) || !is_array($row)", "empty($resolver['notesSearch']) || !is_array($row)", ['send'], ['N-called-0-first']),
    'zero-count': (RUN, "if (!is_array($jt) || !isset($jt['notesSearch']) ||", "if (!is_array($jt) || empty($jt['notesSearch']) ||", ['send'], ['N-called-0-first']),
    'who-old': (JE, "$whoMap[journalNotesWhoKey($nc['key'])][(string)$rk] =", "$whoMap[journalNotesWhoKey('')][(string)$rk] =", ['resolver', 'send'], []),
}
def read(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')
def fit(text, old, new, name):   # the text with the break in it
    if '\r\n' in text: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
    n = text.count(old)
    if n != 1: raise SystemExit("planted break '%s': its text stands there %d times: %r" % (name, n, old[:100]))
    return text.replace(old, new)
def plant(path, old, new, name): t = fit(read(path), old, new, name); open(path, 'wb').write(t.encode('utf-8', 'surrogateescape'))
if __name__ == '__main__':
    bad = 0
    for t, w in ((PAGE, 'PAGE'), (SRV, 'SRV')):
        for k, v in t.items():
            try: fit(read(os.path.join(sys.argv[1], v[0])), v[1], v[2], k)
            except SystemExit as e: bad += 1; print(w, e)
    print('%d and %d breaks, %d do not fit' % (len(PAGE), len(SRV), bad)); sys.exit(1 if bad else 0)
