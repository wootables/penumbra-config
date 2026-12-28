# Faults put into a copy of the page, one at a time: each must turn the named checks red (a check nobody has seen red proves nothing).
#   py -3 mutants.py [--app <folder>] [--only a,b] [--jobs 3] [--list]
import os, re, sys, concurrent.futures as cf
import lab
sys.stdout.reconfigure(encoding='utf-8')
J = 'js/penumbra_journal.js'
M = [   # name, sections of tests.js, checks that must be red, [(file, old, new)]
    ('page-of-100', 'A', 'A-first', [(J, "    var LIST_PAGE = 200;\n", "    var LIST_PAGE = 100;\n")]),
    ('thread-cut', 'A', 'A-whole-thread', [(J, "        _ln.drawn += out.length;\n        return out;", "        out = out.slice(0, most); _ln.drawn += out.length;\n        return out;")]),
    ('no-line', 'A', 'A-line', [(J, "        moreLine('notes');\n        if (!same) list.scrollTop = 0;", "        if (!same) list.scrollTop = 0;")]),
    ('line-not-last', 'C', 'C-line-kept', [(J, "if (el === at) at = at.nextSibling; else list.insertBefore(el, at);", "list.appendChild(el);")]),
    ('nothing-said', 'A', 'A-more-said', [(J, "            L.say(L.busy ? 'Showing all '", "            void (L.busy ? 'Showing all '")]),
    ('all-at-once', 'B', 'B-now,B-steps', [(J, "        first = L.on(LIST_PAGE);", "        first = L.on(all ? Infinity : LIST_PAGE);")]),
    ('filter-goes-on', 'B', 'B-filter-many', [(J, "if (!same) { listStop('notes'); _ln.limit = LIST_PAGE; }", "if (!same) { _ln.limit = LIST_PAGE; }")]),
    ('filter-keeps-limit', 'D', 'D-over', [(J, "if (!same) { listStop('notes'); _ln.limit = LIST_PAGE; }", "if (!same) { listStop('notes'); }")]),
    ('closed-goes-on', 'B', 'B-closed', [(J, "if (run !== L.run || !$('#journalLightbox').is(':visible')) return;", "if (run !== L.run) return;")]),
    ('reopened-still-busy', 'B', 'B-reopened-silent', [(J, "        _ln = lnFresh(); listStop('notes'); listStop('history');", "        _ln = lnFresh(); listStop('history');")]),
    ('reopened-history-busy', 'H', 'H-reopened-silent', [(J, "        _ln = lnFresh(); listStop('notes'); listStop('history');", "        _ln = lnFresh(); listStop('notes');")]),
    ('limit-as-it-was', 'C', 'C-drawn-stays', [(J, "        else if (total > _ln.total) _ln.limit += total - _ln.total;\n", "")]),
    ('limit-not-grown', 'C', 'C-drawn-stays', [(J, "        _ln.limit = _ln.at < _ln.threads.length ? _ln.drawn : Infinity;\n", "")]),
    ('limit-not-all', 'C', 'C-all-stay,C-same-cards', [(J, "        _ln.limit = _ln.at < _ln.threads.length ? _ln.drawn : Infinity;\n", "        _ln.limit = _ln.drawn - 1;\n")]),
    ('all-made-anew', 'CK', 'C-same-cards,C-focus,K-get-read-again', [(J, "if (el && el._html === w.html && !el.querySelector('button:disabled'))", "if (false)")]),
    ('button-stays-off', 'C', 'C-button-on', [(J, " && !el.querySelector('button:disabled')", "")]),
    ('gone-card-stays', 'C', 'C-changed', [(J, "        Object.keys(old).forEach(function (id) { list.removeChild(old[id]); });\n", "")]),
    ('changed-card-stays', 'C', 'C-changed', [(J, "el && el._html === w.html && ", "el && ")]),
    ('empty-line-stays', 'C', 'C-first-ones', [(J, "else if (!$(this).hasClass('journal-more')) list.removeChild(this);", "")]),
    ('line-focus-lost', 'CG', 'C-line-focus,G-line-gone', [(J, "        if (on) flFocus($(box).find('.journal-show-more')[0]", "        if (false) flFocus($(box).find('.journal-show-more')[0]")]),
    ('filter-stays-down', 'D', 'D-many', [(J, "        if (!same) list.scrollTop = 0;\n", "")]),
    ('filter-of-drawn', 'D', 'D-behind', [(J, "keep = !q ? all : all.filter(", "keep = !q ? all : all.slice(0, 200).filter(")]),
    ('filter-one-note', 'E', 'E-filter', [(J, "all.filter(function (t) { return t.notes.some(function (n, i) {", "all.filter(function (t) { return t.notes.slice(0, 1).some(function (n, i) {")]),
    ('words-as-written', 'D', 'D-model', [(J, "n.ATTACH_NAME || ''].join(' ').toLowerCase() + who;", "n.ATTACH_NAME || ''].join(' ') + who;")]),
    ('words-no-file', 'D', 'D-model', [(J, ", n.ATTACH_NAME || ''].join(' ')", "].join(' ')")]),
    ('words-no-row', 'D', 'D-model', [(J, "        ref = i === 0 ? noteRefOf(n) : null;", "        ref = null;")]),
    ('words-row-of-replies', 'D', 'D-model', [(J, "        ref = i === 0 ? noteRefOf(n) : null;", "        ref = noteRefOf(n);")]),
    ('words-not-private', 'D', 'D-model', [(J, "        c[id] = [(t.priv ? 'Private note. ' : '') + ", "        c[id] = ['' + ")]),
    ('words-no-name', 'D', 'D-name', [(J, "return pre + (names[uid] || '@' + uid); })", "return pre + '@' + uid; })")]),
    ('words-no-user-id', 'D', 'D-uid', [(J, "who += ' @' + uid; ", "")]),
    ('words-of-last-list', 'D', 'D-loaded', [(J, "        if (_nq.of !== notesCache) _nq = ", "        if (!_nq.words) _nq = ")]),
    ('names-not-asked', 'D', 'D-name,D-late', [(J, "        if (String(noteFilter).trim()) noteNamesAsk();\n", "")]),
    ('names-asked-each-time', 'D', 'D-ask-fails', [(J, "        q.asked = true;\n", "")]),
    ('late-names-not-shown', 'D', 'D-late', [(J, "            if (String(noteFilter || '').trim()) { paintNotes(); notesSayFound(); }\n", "")]),
    ('more-without-names', 'D', 'D-more-name', [(J, "        if (P.hydrateMentionPills) P.hydrateMentionPills($(els), reportId());\n", "")]),
    ('drawn-while-loading', 'D', 'D-loading', [(J, "        if (!list || !_ln.ready) return;", "        if (!list) return;")]),
    ('no-match-raw', 'D', 'D-none', [(J, "No notes match &ldquo;' + esc(q) + '&rdquo;", "No notes match &ldquo;' + q + '&rdquo;")]),
    ('found-count-of-drawn', 'D', 'D-many-said', [(J, "+ (_ln.drawn < _ln.total ? ' found, the first ' + num(_ln.drawn) + ' shown' : ' shown'));", "+ ' shown');")]),
    ('new-not-first', 'E', 'E-reply', [(J, "            if (root === id && news[id] < i) key = news[id];\n", "")]),
    ('new-by-its-oldest', 'E', 'E-order', [(J, "if (news[root] === undefined && _ln.fresh && _ln.fresh[id] === 2) news[root] = i;", "if (_ln.fresh && _ln.fresh[id] === 2) news[root] = i;")]),
    ('new-meanwhile-moves', 'E', 'E-meanwhile', [(J, "_ln.fresh[id] = opening ? 2 : 1;", "_ln.fresh[id] = 2;")]),
    ('new-forgotten', 'E', 'E-kept', [(J, "        var opening = !_ln.fresh;\n", "        var opening = true;\n")]),
    ('new-for-ever', 'E', 'E-next-time', [(J, "        _ln = lnFresh(); listStop('notes'); listStop('history');", "        _ln.ready = false; listStop('notes'); listStop('history');")]),
    ('new-not-marked', 'E', 'E-mark,E-reply', [(J, "(_ln.fresh && _ln.fresh[n.ID] ? '<span class=\"journal-note-new\">New</span>' : '')", "''")]),
    ('file-note-not-found', 'F', 'F-behind,F-filter-behind', [(J, "        if (t && !$c.length) { _ln.lead = t.id; paintNotes(); $c = noteCardAt(id); }\n", "")]),
    ('file-note-filter-stays', 'F', 'F-filtered', [(J, "{ $('#journalSearch').val(''); setNoteFilter(''); $c = noteCardAt(id); }", "{ }")]),
    ('file-note-filter-goes', 'F', 'F-filter-behind', [(J, "        if (t && _ln.threads.every(function (x) { return x.id !== t.id; })) {", "        if (t) {")]),
    ('focus-lost', 'GH', 'G-first-new,G-all,H-more', [(J, "        if (had) flFocus(first);\n", "")]),
    ('orphans-lost', 'D', 'D-model-all', [(J, "            if (root !== id && byId[root]) {", "            if (root !== id) {")]),
    ('replies-newest-first', 'A', 'A-whole-thread', [(J, "t.notes = t.notes.concat(reps[t.id].sort(", "t.notes = t.notes.concat([].concat(reps[t.id]) || (")]),
    ('private-one-by-one', 'I', 'I-private', [(J, "out.push({ id: id, notes: [n], priv: !!priv[root], key: key });", "out.push({ id: id, notes: [n], priv: !!(JP && JP.isPrivate(n)), key: key });")]),
    ('audience-other-order', 'I', 'I-private', [(J, "JP.audience(t.notes.slice().reverse(), n.ID)", "JP.audience(t.notes, n.ID)")]),
    ('bar-of-the-thread', 'I', 'I-bar', [(J, "? P.journalDeleteBar(notesCache, n) : ''; }", "? P.journalDeleteBar(t ? t.notes : notesCache, n) : ''; }")]),
    ('no-bar', 'I', 'I-bar', [(J, "return (n && P.journalDeleteBar && !(t && !P.journalDeleteBar(t.notes, n)))", "return (n && P.journalDeleteBar && !t)")]),
    ('copy-as-before', 'I', 'I-copy', [(J, "        _ln = lnFresh(); listStop('notes'); listStop('history');", "        listStop('notes'); listStop('history');")]),
    ('copy-goes-on', 'I', 'I-copy-wait', [(J, "        _ln = lnFresh(); listStop('notes'); listStop('history');", "        listStop('history');")]),
    ('history-all-drawn', 'H', 'H-first', [(J, "        histOn(LIST_PAGE);\n", "        histOn(Infinity);\n")]),
    ('history-goes-on', 'H', 'H-not-said-yet', [(J, "        _histDrawn = 0; listStop('history');\n", "        _histDrawn = 0;\n")]),
    ('history-export-drawn', 'H', 'H-export', None),
    ('history-rows-as-changes', 'H', 'H-latest,H-latest-all', [(J, "_histLatest = !!latest;", "_histLatest = false;")]),
    ('history-no-line', 'H', 'H-first', [(J, "        moreLine('history');\n", "")]),
    ('history-place-lost', 'H', 'H-more', [(J, "        return ul.children[was];", "        return ul.children[0];")]),
]
def main():
    a = sys.argv[1:]
    def opt(n, d=None):
        if n not in a: return d
        i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
    app, only, jobs = opt('--app', lab.LIVE), opt('--only'), int(opt('--jobs', '3'))
    if '--list' in a: print('\n'.join(m[0] for m in M)); return 0
    src = lab.rd(app + '/' + J); export = lab.pnblift.find(src, 'exportHistoryCsv', lang='js')['text']
    M2 = [(n, s, r, e if e else [(J, export, export.replace('_histShown', '_histShown.slice(0, _histDrawn)'))]) for n, s, r, e in M]
    todo = [m for m in M2 if not only or m[0] in only.split(',')]
    js = lab.text('tests.js')
    def one(m):
        n, sec, red, ed = m; by = {}
        for f, o, w in ed: by.setdefault(f, []).append((o, w))
        try: out = lab.edge(lab.page(app, 'var ONLY = "%s";\n' % sec + js, edits=by), wait=200)
        except SystemExit as x: return n, False, str(x)
        bad = set(re.findall(r'(?m)^FAIL (\S+)', out)); miss = [r for r in red.split(',') if r not in bad]
        return n, not miss and 'TOTAL' in out, ('red: ' + ' '.join(sorted(bad)) if not miss else 'STAYED GREEN: ' + ' '.join(miss) + ' (red: ' + ' '.join(sorted(bad)) + ')') + ('' if 'TOTAL' in out else ' NO TOTAL ' + out[-200:])
    ok = 0
    with cf.ThreadPoolExecutor(jobs) as ex:
        for n, good, why in ex.map(one, todo): ok += good; print(('caught  ' if good else 'MISSED  ') + n + '   ' + why[:300], flush=True)
    print('MUTANTS %d of %d caught' % (ok, len(todo))); print('RESULT: ' + ('GREEN' if ok == len(todo) else 'RED')); return 0 if ok == len(todo) else 1
if __name__ == '__main__': sys.exit(main())
