# Planted faults for the journal columns' filter menu and a date column's options (2026-12-28, jfilter + dateopts): one rule broken at a
# time, each must turn the checks named for it red.
#   py -3 mut_jcols.py <build> [--only a,b] [--near]      (--near: only whether every text still fits the build; three at a time, about 4 minutes)
import os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(sys.argv[1]); a = sys.argv[2:]
only = a[a.index('--only') + 1].split(',') if '--only' in a else None
P = os.environ.get('NT_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
J, C, F, S = 'js/main.js', 'js/penumbra_colmenu.js', 'js/penumbra_fields.js', 'manage_journal.php'
CELL, ADD, HEAD, GRP, ALT, DC, DE, DS, NAME, SEL = 'date_jfcell', 'date_jfadd', 'date_jfhead', 'date_jfgroup', 'date_jfalt', 'date_docell', 'date_doedit', 'date_dosame', 'date_jfname', 'date_jfsel'
M = [   # name, file, old, new, scenario (None: the server's), the checks that go red
    ('range-name', J, "if (pair && text.substr(at, pair.length) === pair)", "if (false)", ADD, ['JA-span']),
    ('typed', J, "        if (!J) return text;\n        var st = _pnbFsState(text, []), hit = false;", "        return text;\n        var st = _pnbFsState(text, []), hit = false;", ADD, ['JA-typed']),
    ('toggle-ex', J, "if (/^__JOURNAL_TOGGLE__/i.test(String(col)) && (value ===", "if (false && (value ===", ADD, ['JA-flip']),
    ('unknown', J, "return (c.kind === 'notes' || c.note) ? journalNotesUnknown()", "return false; return (c.kind === 'notes' || c.note) ? journalNotesUnknown()", None, None),   # stood in for on the page: only that it fits
    ('unknown-cell', J, "(J.kind === 'notes' || (window.Penumbra.journalColUnknown && window.Penumbra.journalColUnknown(J.src)))", "(J.kind === 'notes')", HEAD, ['JH-unknown-alt']),
    ('unknown-head', C, "disabled: !!(jf && jf.unknown), why: JRN_WAIT", "disabled: false, why: JRN_WAIT", HEAD, ['JH-unknown']),
    ('count', J, "var fsVals = f.jrn ? function (row) { return [_pnbJournalFilterValue(row, f.jrn)]; } : nested", "var fsVals = nested", HEAD, ['JH-pick']),
    ('blank-toggle', J, "blank: J.kind !== 'toggle', az: true, jrn: J.src", "blank: true, az: true, jrn: null", HEAD, ['JH-toggle']),
    ('order', J, "var ord = J.kind === 'toggle' ? ['\\u2611', '\\u2610'] :", "var ord = J.kind === 'toggle' ? ['\\u2610', '\\u2611'] :", HEAD, ['JH-toggle']),
    ('words', C, "'(Blank)' : (v.label || v.v)) + '</span>'", "'(Blank)' : v.v) + '</span>'", HEAD, ['JH-toggle']),
    ('notes-list', C, "if ((!isJournal(col) || (jf && jf.kind !== 'notes')) && !isNum", "if ((!isJournal(col) || jf) && !isNum", HEAD, ['JH-notes']),
    ('notes-swap', J, "mine.forEach(function (p) { var t = lib.remove(text, p); if (t !== null) text = t; });", "", HEAD, ['JH-notes-swap']),
    ('notes-off', C, "A.filterNotes(col, now === x[0] ? null : x[0]);", "A.filterNotes(col, x[0]);", HEAD, ['JH-notes-off']),
    ('day-bound', J, "if (J) return jd ? { kind: 'date', bound: jd } : null;", "if (J) return null;", CELL, ['JF-date-list']),
    ('notes-first', C, "return first === 'without' ? l.reverse() : l;", "return l;", CELL, ['JF-notes-none-list']),
    ('toggle-first', C, "(cv === '\\u2611' ? [cv, '\\u2610'] : [cv, '\\u2611'])", "['\\u2611', '\\u2610']", CELL, ['JF-toggle-off-list']),
    ('notes-group', J, "if (!J || J.kind === 'notes' || !P.journalToggleGroupLabel", "if (!J || !P.journalToggleGroupLabel", HEAD, None),
    ('group-name', C, "(typeof A.journalGroupToken === 'function' ? A.journalGroupToken(col) : null) : col;", "null : col;", GRP, ['JG-pick', 'JG-toggle', 'JG-date']),
    ('alt-journal', C, "if (!c || c.nested || !col || col === '#' || !A ||", "if (!c || c.nested || !col || col === '#' || isJournal(col) || !A ||", ALT, ['JL-pick', 'JL-notes']),
    ('alt-notes', C, "if (jn && jn.kind === 'notes' && !jn.unknown) {", "if (false) {", ALT, ['JL-notes']),
    ('pick-off', F, "why = iso === cur ? '' : dayOut(def, iso);", "why = '';", DC, ['D-off', 'D-bulk']),
    ('picks-own', F, "var ids = def && Array.isArray(def.picks) ? def.picks : DAY_PICKS_STD;", "var ids = DAY_PICKS_STD;", DC, ['D-list']),
    ('box-out', F, "var out = (iso && iso !== _box.open) ? dayOut(def, iso) : '';", "var out = '';", DC, ['D-over', 'D-enter']),
    ('box-held', F, "var out = (iso && iso !== _box.open) ? dayOut(def, iso) : '';", "var out = iso ? dayOut(def, iso) : '';", DC, ['D-held']),
    ('box-enter', F, "if (v && (!b.iso || b.out)) return;", "if (v && !b.iso) return;", DC, ['D-enter']),
    ('box-cal', F, "minDate: limitOf(def, 'min') ? dayM(limitOf(def, 'min')).toDate() : null, ", "", DC, ['D-cal']),
    ('box-hint', F, "(limitsSay(def) ? esc(limitsSay(def)) + ' ' : '') + ", "", DC, ['D-hint']),
    ('edge', F, "hi && iso > hi ?", "hi && iso >= hi ?", DC, ['D-off']),
    ('clone', F, "            if (f.max) dc.max = f.max;\n", "", DE, ['E-save', 'E-read']),
    ('clone-picks', F, "            if (Array.isArray(f.picks)) dc.picks = f.picks.slice();\n", "", DE, ['E-undo']),
    ('crossed', F, "if (other && (which === 'min' ? iso > other : iso < other))", "if (false)", DE, ['E-crossed']),
    ('kept-day', F, ": readDay(v);\n        $in.val(v);", ": v;\n        $in.val(v);", DE, ['E-fixed']),
    ('std', F, "if (!strange.length && ids.join() === DAY_PICKS_STD.join()) delete c.picks; else ", "", DE, ['E-std']),
    ('saved', J, "var dd = penumbraDateFieldOpts({ key: f.key, type: 'date', label: f.label || 'Due' }, f);", "var dd = { key: f.key, type: 'date', label: f.label || 'Due' };", DE, ['E-save']),
    ('read', J, "var dd = penumbraDateFieldOpts({ key: key, type: 'date', label: clip(f.label, 'Due') }, f)", "var dd = { key: key, type: 'date', label: clip(f.label, 'Due') }", DE, ['E-read', 'E-clean']),
    ('month', S, "$mon + 1, (int)$m[1]) : null;\n}", "$mon, (int)$m[1]) : null;\n}", DS, ['P-same']),
    ('srv-rule', S, "if ($dayWhy !== null) return $dayWhy;", "", None, ['over', 'under', 'fixed']),
    ('srv-slack', S, "'-' : '+') . '1 day'));", "'-' : '+') . '0 day'));", None, ['a day to spare|the other way']),   # which one, by the hour: the rest of the world covers the other
    ('srv-slack2', S, "if ($lim !== $def[$k]) {", "if (true) {", None, ['a fixed one has none']),
    ('srv-far', S, "array('Pacific/Kiritimati', 'Etc/GMT+12')", "array()", None, ['begun elsewhere', 'not over elsewhere']),
    ('srv-far2', S, "array('Pacific/Kiritimati', 'Etc/GMT+12')", "array('Pacific/Kiritimati')", None, ['not over elsewhere']),
    ('left-out', J, "((c.op === '=') === want ? '\\u2611' : '\\u2610') + ')$/'; }", "(want ? '\\u2611' : '\\u2610') + ')$/'; }", NAME, ['JN-left-tick']),
    ('old-name', J, "if (c.name.toUpperCase() === J.col) return p;", "return p;", NAME, ['JN-pick', 'JN-date', 'JN-ticked']),
    ('old-many', J, "js = _pnbFsState(_pnbHdrBoxText(_pnbHdrJournal(K), outText), jf);", "js = _pnbFsState(outText, jf);", NAME, ['JN-pick-sel', 'JN-sel-typed']),
    ('sel-one', J, "one = /^__JOURNAL_TOGGLE__/.test(K) && byCol[K].length === 1;", "one = false;", NAME, ['JN-sel-ex']),
    ('notes-forms', J, "/^(?:!= empty|!= 0|> 0|>= 1)$/", "/^(?:!= empty)$/", NAME, ['JN-notes1', 'JN-notes4']),
    ('sel-stale', C, "(!selMemo.base.jrn || Date.now() - selMemo.at < 300)", "true", SEL, ['JS-again']),
    ('sel-wait', C, "sel.n > SEL_MAX || sel.wait, why", "sel.n > SEL_MAX, why", SEL, ['JS-wait']),
    ('alt-wait', C, "            if (jn) {   // not loaded", "            if (false) {   // not loaded", SEL, ['JS-alt-still']),
    ('order-both', F, "{ commitLimit(also); f = defOf(fk); }", "{ }", DE, ['E-order-both']),
    ('fiscal', F, "!/\\d/.test(v) || /\\b(?:today|now|sysdate|yesterday|tomorrow|this|last|next|ago|ahead|from|days?|weeks?|months?|quarters?|years?|fiscal)", "/\\b(?:today|now|sysdate|yesterday|tomorrow|this|last|next|ago|ahead)", DE, ['E-fiscal']),
    ('srv-notes', 'penumbra_search.php', "if ($notesSearch !== null) $aliasCols = _search_notes_alias($toggleResolver) + $aliasCols;", "", 'srv', ['JS-21', 'JS-22']),
    ('srv-keys', S, "if (isset($fd[$lk]) && is_string($fd[$lk]) && trim($fd[$lk]) !== '' && strlen($fd[$lk]) <= 60) ", "", None, ['BROKE']),   # an odd shape stops it
]
def rd(p): return open(p, encoding='utf-8', newline='').read()
def one(m):
    name, f, old, new, scn, want = m
    t = rd(os.path.join(D, f)); eol = '\r\n' if '\r\n' in t else '\n'; t = t.replace('\r\n', '\n')
    if t.count(old) != 1: return name, 'LOST', '%d places' % t.count(old)
    if '--near' in a or want is None: return name, 'fits', ''
    w = tempfile.mkdtemp(prefix='pnb_mj_')
    try:
        for x in ('js', 'css'): shutil.copytree(os.path.join(D, x), os.path.join(w, x))
        for x in os.listdir(D):
            if x.endswith('.php'): shutil.copy(os.path.join(D, x), w)
        open(os.path.join(w, f), 'w', encoding='utf-8', newline='').write(t.replace(old, new).replace('\n', eol))
        if scn is None: c = [os.path.join(P, 'php.exe'), '-n', os.path.join(HERE, 't_dateopts.php'), w.replace('\\', '/')]
        elif scn == 'srv': c = [os.path.join(P, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(P, 'ext').replace('\\', '/'), '-d', 'extension=mbstring', os.path.join(HERE, 't_jfilter.php'), w.replace('\\', '/')]
        elif scn.startswith('date_do'): c = [sys.executable, os.path.join(HERE, 't_dateopts.py'), w, '--scn', scn]
        else: c = [sys.executable, os.path.join(HERE, 'pagerun_group.py'), '--dir', w, '--probes', os.path.join(HERE, 'p_jfilter.js'), '--scn', scn]
        r = subprocess.run(c, capture_output=True, cwd=HERE, env=dict(os.environ, PYTHONIOENCODING='utf-8'), timeout=240); o = (r.stdout + r.stderr).decode('utf-8', 'replace')
        red = re.findall(r'(?m)^\s*(?:BUG|FAIL)\b[ :]+(.*)$', o)
        if not re.search(r'TOTAL', o): return (name, 'caught', '') if want == ['BROKE'] else (name, 'BROKE', o[-300:].replace('\n', ' | '))
        miss = [x for x in want if not any((q == x or q.startswith(x + ':') or q.startswith(x + ' ') or (scn is None and any(y in q for y in x.split('|')))) for q in red)]
        return name, 'caught' if not miss else 'MISSED', '' if not miss else 'still green: %s; red: %s' % (miss, [q[:40] for q in red])
    except subprocess.TimeoutExpired: return name, 'BROKE', 'timed out'
    finally: shutil.rmtree(w, ignore_errors=True)
todo = [m for m in M if not only or m[0] in only]; bad = 0
with ThreadPoolExecutor(1 if '--near' in a else int(os.environ.get('NT_LANES', 3))) as x:
    for n, s, d in x.map(one, todo):
        ok = s in ('caught', 'fits'); bad += not ok; print(('ok   ' if ok else 'BAD  ') + n + ' ' + s + (': ' + d if d else ''), flush=True)
print('%d faults, %d bad' % (len(todo), bad)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
