# The scenarios of run.py (which executes this file): each has a journal of its own behind its page.
NAMES = ['#', 'Done', 'Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on', 'Internal', 'PROTOCOL NO.', 'PROTOCOL TYPE', 'TITLE', 'APPROVAL DATE', 'STATUS']
EMPTY = {'NOTES': '', 'NOTES__n1a': '', 'BY____notes__n1a': '', 'ON____notes__n1a': '', 'NOTES__n2b': ''}
def line(**k): return dict(EMPTY, **k)
FI = dict(BY____notes__n1a='', ON____notes__n1a='')
def pi(text, who): return {'NOTES__n1a': text, 'BY____notes__n1a': who, 'ON____notes__n1a': TODAY}
SEEDED = {0: line(NOTES='2a reply to it', **pi('PI says yes', 'kim')), 1: line(NOTES__n2b='1internal only'), 2: line(NOTES='1third row, first column', **pi('PI says no', 'lee'))}
def table(r, p): return {i: l for i, l in enumerate(r.j(p, 'NC.all()')) if l != EMPTY}

def s_cells(r):   # every column on the report, in order, with its own notes; none of one that was taken off, or that nobody knows
    r.seed(); r.W.ask(do='x', sql="INSERT INTO PENUMBRA_JOURNAL (REPORT_ID, SCOPE, ROW_KEY, NOTE_TEXT, CREATED_BY, NOTE_COL) VALUES (100, 'row', :1, 'of a column nobody knows', 'pat', 'n9z')", b=[rk(3)])
    p = r.open(); r.is_('C-heads', r.j(p, 'NC.heads()'), NAMES); r.is_('C-rows', table(r, p), SEEDED)
    q = r.calls('row_notes'); r.rec('C-asked', len(q) == 1 and q[0]['get'].get('note_cols') == '1', [c['get'] for c in q])
    b = r.j(p, '[NC.btn(0, "").title, NC.btn(0, "n1a").title, NC.btn(0, "n2b").title, NC.btn(1, "n2b").getAttribute("aria-label")]')
    r.is_('C-says', b, ['2 notes on this row (Notes) - click to view. Newest: a reply to it', "This row's note (PI feedback) - click to see or edit it: PI says yes", 'Add a note about this row (Internal)', '1 note on this row (Internal) - click to view. Newest: internal only'])
    r.is_('C-html', p.ev('document.getElementById("resultsTable").textContent.indexOf("kept, not shown") + document.getElementById("resultsTable").textContent.indexOf("nobody knows")'), -2)
    r.shot(p, 'nc_cells')

def s_write(r):   # a note written, answered, changed and deleted in one column: the others stay as they are
    r.seed(); p = r.open(); n0 = len(r.rows())
    c = r.card(p, 1, 'n2b'); r.rec('W-card', c and c['title'] == 'Internal' and c['ref'] == '25402 · Exempt' and [n['text'] for n in c['notes']] == ['internal only'] and not c['shared'], c)
    r.type(p, 'a second one'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.last()
    r.rec('W-post', len(r.rows()) == n0 + 1 and (x['ROW_KEY'], x['NOTE_COL'], x['PARENT_ID'], x['NOTE_TEXT'], x['CREATED_BY']) == (rk(1), 'n2b', None, 'a second one', 'kim'), x)
    want = dict(SEEDED); want[1] = line(NOTES__n2b='2a second one'); r.is_('W-table', table(r, p), want)
    c = r.j(p, 'NC.card()'); r.is_('W-card-after', [n['text'] for n in c['notes']], ['internal only', 'a second one'])
    # an answer to pat's: in its thread, and in its column
    p.click('.journal-pvnote-card .journal-rownote-item[data-note-id="%s"] .journal-rownote-reply-btn' % [n for n in c['notes'] if n['text'] == 'internal only'][0]['id']); time.sleep(0.2)
    r.type(p, 'an answer'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.last(); pat = r.rows("NOTE_TEXT = 'internal only'")[0]
    r.rec('W-reply', (x['ROW_KEY'], x['NOTE_COL'], x['PARENT_ID'], x['NOTE_TEXT']) == (rk(1), 'n2b', pat['ID'], 'an answer'), x)
    # kim's own, changed; then deleted
    mine = r.rows("NOTE_TEXT = 'a second one'")[0]['ID']; at = '.journal-pvnote-card .journal-rownote-item[data-note-id="%s"] ' % mine
    p.click(at + '.journal-rownote-edit-btn'); time.sleep(0.2); r.type(p, ', changed'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.rows('ID = %s' % mine)[0]
    r.rec('W-edit', x['NOTE_TEXT'] == 'a second one, changed' and x['NOTE_COL'] == 'n2b', x)
    want[1] = line(NOTES__n2b='3an answer'); r.is_('W-table2', table(r, p), want)
    p.click(at + '.journal-rownote-del'); time.sleep(0.8); r.quiet(p); r.rec('W-del', not r.rows('ID = %s' % mine) and len(r.rows()) == n0 + 1, r.j(p, 'window.__confirms'))
    want[1] = line(NOTES__n2b='2an answer'); r.is_('W-table3', table(r, p), want)
    # the same row, the first column: nothing of Internal's in its card, and what is written there goes there
    c = r.card(p, 1, ''); r.rec('W-first', c['title'] == 'Notes' and c['notes'] == [] and c['n'] == 1, c)
    r.type(p, 'for the first'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.last(); r.rec('W-first-post', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(1), None, 'for the first'), x)
    want[1] = line(NOTES='1for the first', NOTES__n2b='2an answer'); r.is_('W-table4', table(r, p), want)
    r.rec('W-asked', all('note_col' not in (c['body'] or {}) for c in r.calls('add')), 'the column goes along in the row key alone')

def s_shared(r):   # a Shared note: one for each row and column; two who write it at once
    r.seed(); p = r.open(); n0 = len(r.rows())
    c = r.card(p, 1, 'n1a'); r.rec('S-card', c['title'] == 'PI feedback' and c['shared'] and c['box'] == '', c)
    r.type(p, 'asked again'); r.press(p, '.journal-pvnote-card .pnb-sharednote-save', 0.6); x = r.last()
    r.rec('S-save', len(r.rows()) == n0 + 1 and (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(1), 'n1a', 'asked again'), x)
    want = dict(SEEDED); want[1] = line(NOTES__n2b='1internal only', **pi('asked again', 'kim')); r.is_('S-table', table(r, p), want)
    # lee changes the row's note meanwhile: kim is told, and nothing is lost
    p.key('Escape'); time.sleep(0.3); c = r.card(p, 0, 'n1a'); r.rec('S-other', c['title'] == 'PI feedback' and c['text'] == 'PI says yes', c)
    p.click('.journal-pvnote-card .pnb-sharednote-editbtn'); time.sleep(0.3); i = r.rows("NOTE_TEXT = 'PI says yes'")[0]['ID']
    a = r.W.ask(do='run', action='edit', user='lee', body={'action': 'edit', 'note_id': i, 'note_text': 'lee was first', 'base_text': 'PI says yes'}); assert a['j']['status'] == 'success', a
    r.type(p, ' and more'); r.press(p, '.journal-pvnote-card .pnb-sharednote-save', 0.8); c = r.j(p, 'NC.card()')
    r.rec('S-clash', r.rows('ID = %s' % i)[0]['NOTE_TEXT'] == 'lee was first' and 'and more' in (c['box'] or ''), [c, r.rows('ID = %s' % i)[0]['NOTE_TEXT']])
    # what only kim wrote, in the first column (a Discussion) of the same row: a note of its own
    r.rec('S-first-kept', [x['NOTE_TEXT'] for x in r.rows("ROW_KEY = '%s' AND NOTE_COL IS NULL" % rk(0))] == ['first here', 'a reply to it'], r.rows())

def s_drafts(r):   # what is being written in one column's box is not in another's, and is still there on the way back
    r.seed(); p = r.open()
    r.card(p, 1, 'n2b'); r.type(p, 'half a sentence'); c = r.card(p, 1, 'n1a'); r.rec('D-other', c['n'] == 1 and c['title'] == 'PI feedback' and c['box'] == '', c)
    r.type(p, 'a shared draft'); c = r.card(p, 1, ''); r.rec('D-first', c['n'] == 1 and c['title'] == 'Notes' and c['box'] == '', c)
    c = r.card(p, 1, 'n2b'); r.rec('D-back', c['title'] == 'Internal' and c['box'] == 'half a sentence', c)
    c = r.card(p, 1, 'n1a'); r.rec('D-back-shared', c['title'] == 'PI feedback' and c['box'] == 'a shared draft', c)
    r.rec('D-nothing-sent', not r.calls('add')[len(NOTES):] and len(r.rows()) == len(NOTES), len(r.rows()))

def s_private(r):   # a private thread in one column; a Shared note offers none
    r.seed(); p = r.open()
    c = r.card(p, 2, 'n1a'); a = p.ev('[].filter.call(document.querySelectorAll(".journal-pvnote-card .journal-rownote-private, .journal-pvnote-card .journal-rownote-priv-btn"), NC.seen).length')
    r.card(p, 2, 'n2b'); b = p.ev('[].filter.call(document.querySelectorAll(".journal-pvnote-card .journal-rownote-private"), NC.seen).length'); r.rec('P-box', a == 0 and b == 1, [a, b])
    r.type(p, 'for me alone'); p.click('.journal-pvnote-card .journal-rownote-private'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.last()
    r.rec('P-post', (x['NOTE_COL'], x['IS_PRIVATE'], x['NOTE_TEXT']) == ('n2b', '1', 'for me alone'), x)
    q = r.open(user='lee', state=False); r.is_('P-lee', r.j(q, 'NC.cell(2, "n2b")'), ['', '']); r.is_('P-kim', r.j(p, 'NC.cell(2, "n2b")'), ['1', 'for me alone'])
    p.click('.journal-pvnote-card .journal-rownote-priv-btn'); time.sleep(0.8); r.quiet(p); x = r.rows('ID = %s' % x['ID'])[0]; r.rec('P-flip', (x['NOTE_COL'], x['IS_PRIVATE']) == ('n2b', '0'), [x, r.j(p, 'window.__confirms')])

def s_filter(r):   # a word is looked for in every column's notes, a column's name asks its own
    vo = dict(THREE, journalNotesLabel='Remarks', journalNotesOld=['Comments'], journalNotesMore=[dict(MORE[0], oldLabels=['Feedback'])] + MORE[1:] + [GONE]); r.seed(vo); p = r.open(vo)
    def find(q):
        p.ev('jQuery("#tableSearch").val(%s); Promise.resolve(__JR.runTableSearch()).then(function () { return 1; })' % json.dumps(q)); time.sleep(0.3); return r.j(p, 'NC.shown()')
    every = list(range(36)); no = lambda *x: [i for i in every if i not in x]
    for i, q, want in (('F-all', '', every), ('F-word-first', 'reply to it', [0]), ('F-word-shared', 'PI says', [0, 2]), ('F-word-second', 'only', [1]), ('F-gone', 'kept, not shown', []),
                       ('F-col', 'PI feedback = says no', [2]), ('F-col-other', 'Internal = says no', []), ('F-first', 'Remarks = third', [2]), ('F-old', 'Comments = third', [2]), ('F-old2', 'Feedback = says yes', [0]),
                       ('F-empty', 'PI feedback = empty', no(0, 2)), ('F-empty2', 'Internal = empty', no(1)), ('F-count', 'Internal > 0', [1]), ('F-not', 'PI feedback != "says yes"', no(0)),
                       ('F-who', 'PI feedback last by = lee', [2]), ('F-when', 'PI feedback last on = 2026-12-19', [0, 2]), ('F-both', 'Remarks = first AND PI feedback = yes', [0]), ('F-word-not', '!= "PI says"', no(0, 2)),
                       ('F-goneby', 'Old remarks = kept', None)):
        got = find(q)
        if want is None: r.rec(i, got != [0], [q, got]); continue
        r.rec(i, got == want, [q, got if len(got) < 12 else '%d rows' % len(got)] + ([] if got == want else ['want', want if len(want) < 12 else '%d rows' % len(want)]))

def s_sort(r):   # a click on a column's heading sorts by its own notes
    r.seed(); p = r.open()
    def order(dc, n=1):
        for _ in range(n): p.click('#tableHeader th[data-column="%s"]' % dc); time.sleep(1.0)   # two quick clicks are a double click
        return r.j(p, 'NC.shown()')
    a = order('__JOURNAL_NOTES__n2b'); b = order('__JOURNAL_NOTES__n2b'); r.rec('O-second', 1 in (a[0], b[0]) and 1 in (a[-1], b[-1]), [a[:3], a[-3:], b[:3], b[-3:]])
    a = order('__JOURNAL_NOTES__n1a'); b = order('__JOURNAL_NOTES__n1a'); r.rec('O-shared', set([0, 2]) in (set(a[:2]), set(b[:2])) and set([0, 2]) in (set(a[-2:]), set(b[-2:])), [a[:3], a[-3:], b[:3], b[-3:]])
    a = order('__JOURNAL_BY____notes__n1a'); b = order('__JOURNAL_BY____notes__n1a'); r.rec('O-by', [0, 2] in (a[:2], a[-2:]) and [2, 0] in (b[:2], b[-2:]), [a[:3], a[-3:], b[:3], b[-3:]])

def s_copy(r):   # copies and downloads carry the columns that are to go out, each under its name, and no other
    r.seed(); p = r.open()
    out = lambda: r.j(p, '(function () { var c = __JR.getExportData("csv").content.split("\\n")[0], j = JSON.parse(__JR.getExportData("json").content), h = __JR.getExportData("html", { allPages: true }).content, d = document.createElement("div"); d.innerHTML = h;'
                         ' return { csv: c, row0: j[0], row1: j[1], keys: Object.keys(j[0]), ths: [].map.call(d.querySelectorAll("thead th"), NC.txt), all: h.indexOf("internal only") + h.indexOf("kept, not shown") + JSON.stringify(j).indexOf("internal only"), n: j.length }; })()')
    a = out(); want = ['PROTOCOL NO.', 'PROTOCOL TYPE', 'TITLE', 'APPROVAL DATE', 'STATUS']
    r.rec('X-names', a['keys'][-9 if 'Done' in a['keys'] else -8:] and [k for k in a['keys'] if k in ('Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on', 'Internal', 'Old remarks')] == ['Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on'], a['keys'])
    r.is_('X-values', [a['row0'].get(k) for k in ('Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on')], ['%s kim: first here\n  \u21b3 %s lee: a reply to it' % (TODAY, TODAY), 'PI says yes', 'kim', TODAY])
    r.is_('X-values-1', [a['row1'].get(k) for k in ('Notes', 'PI feedback', 'PI feedback last by')], ['', '', '']); r.is_('X-internal', a['all'], -3)
    r.rec('X-html', [x for x in a['ths'] if x in ('Notes', 'PI feedback', 'Internal', 'PI feedback last by', 'PI feedback last on')] == ['Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on'], a['ths'])
    p.ev('document.getElementById("copyActionsBtn") && document.getElementById("copyActionsBtn").click(); 1'); time.sleep(0.3); o = r.j(p, '[].map.call(document.querySelectorAll("#copyColumnSelector option"), function (o) { return o.textContent.trim(); })')
    r.rec('X-picker', 'PI feedback' in o and 'Internal' not in o and 'Notes' in o, o)
    # the second column alone goes out
    q = r.open(dict(ONE, journalNotesMore=[{'key': 'n2b', 'label': 'Internal', 'export': True}, MORE[0] and {'key': 'n1a', 'label': 'PI feedback', 'mode': 'shared'}]))
    k = r.j(q, 'Object.keys(JSON.parse(__JR.getExportData("json").content)[0])'); t = q.ev('__JR.getExportData("csv").content'); r.rec('X-second-only', 'Internal' in k and 'Notes' not in k and 'PI feedback' not in k and 'internal only' in t and 'first here' not in t and 'PI says' not in t, k)

def s_group(r):   # grouped: every band's rows have all the columns, and a note moves its row to its writer's band
    r.seed(); G = {'groupBy': 'PI feedback last by', 'visibleColumns': [1, 0, 2, 3, 4], 'groupStartDepth': 3}; p = r.open(st=G); time.sleep(0.6)
    bands = lambda: r.j(p, '[].map.call(document.querySelectorAll("#groupedResultsContainer .group-header"), NC.txt)')
    b = bands(); r.rec('G-bands', len(b) == 3 and any('kim' in x for x in b) and any('lee' in x for x in b), b)
    h = r.j(p, '[].map.call(NC.tr(1).closest("table").tHead.rows[NC.tr(1).closest("table").tHead.rows.length - 1].children, NC.txt)'); r.shot(p, 'nc_group')
    r.rec('G-heads', [x for x in h if x in NAMES[1:]][:6] == ['Done', 'Notes', 'PI feedback', 'PI feedback last by', 'PI feedback last on', 'Internal'], h[:14]); r.is_('G-rows', table(r, p), SEEDED)
    c = r.card(p, 1, 'n1a'); r.type(p, 'moved'); r.press(p, '.journal-pvnote-card .pnb-sharednote-save', 1.2); r.is_('G-stays', bands(), b); p.key('Escape'); time.sleep(0.9); b = bands(); want = dict(SEEDED); want[1] = line(NOTES__n2b='1internal only', **pi('moved', 'kim'))
    r.is_('G-after', table(r, p), want); r.is_('G-band-after', b, ['[Blank]33', 'kim2', 'lee1'])   # the row moves once its card is closed (under an open one it stays)

def menu(r, p, sel):   # a right click's menu
    b = p.box(sel); r.mouse(p, b[0] + min(b[2] / 2, 60), b[1] + b[3] / 2, 'right')
    p.until('document.querySelector(".pnb-hm-item")', 3); time.sleep(0.2); return r.j(p, 'NC.menu()')
def pick(p, words):   # an item of the open menu by its first words; not there: the checks after it say so
    if not p.ev('[].some.call(document.querySelectorAll(".pnb-hm-item"), function (e) { return NC.seen(e) && NC.txt(e).replace(/^\u2713\\s*/, "").indexOf(%s) === 0; })' % json.dumps(words)): return
    p.click('([].filter.call(document.querySelectorAll(".pnb-hm-item"), function (e) { return NC.seen(e) && NC.txt(e).replace(/^\u2713\\s*/, "").indexOf(%s) === 0; })[0])' % json.dumps(words)); time.sleep(0.5)

def s_menus(r):   # a row's menu has an entry for each Notes column, the cell's own first
    r.seed(); p = r.open(); note = lambda m: [x for x in m if 'note' in x.lower()]
    a = note(menu(r, p, '(NC.td(0, "2"))')); r.is_('M-row', a, ['Notes for this row (Notes)...', "Edit this row's note (PI feedback)...", 'Add a note to this row (Internal)...']); r.shot(p, 'nc_menu')
    pick(p, 'Add a note to this row (Internal)'); r.quiet(p); c = r.j(p, 'NC.card()'); r.rec('M-row-opens', c and c['key'] == rk(0, 'n2b') and c['title'] == 'Internal', c); p.key('Escape'); time.sleep(0.3)
    a = note(menu(r, p, '(NC.td(1, "__JOURNAL_NOTES__n1a"))')); r.is_('M-own-first', a, ["Write this row's note (PI feedback)...", 'Add a note to this row (Notes)...', 'Notes for this row (Internal)...']); p.key('Escape'); time.sleep(0.3)
    a = menu(r, p, '#tableHeader th[data-column="__JOURNAL_NOTES__n2b"]'); r.rec('M-head', any(x.startswith('Hide') for x in a), a)
    pick(p, [x for x in a if x.startswith('Hide')][0][:14]); time.sleep(0.4); h = r.j(p, 'NC.heads()'); r.is_('M-hide', h, [x for x in NAMES if x != 'Internal'])

def s_fmenu(r):   # the menus' filter items (jfilter) of each Notes column and of its own Who and When; two that hold at once
    r.seed(); p = r.open(); ALL = list(range(36)); no = lambda *x: [i for i in ALL if i not in x]; now = lambda: [p.ev('jQuery("#tableSearch").val()'), sorted(r.j(p, 'NC.shown()'))]
    def items(sel):   # its Filter list
        a = menu(r, p, sel); p.click('([].filter.call(document.querySelectorAll(".pnb-hm-item"), function (e) { return NC.seen(e) && NC.txt(e).replace("\u203a", "") === "Filter"; })[0])'); p.until("NC.menu().length > %d" % len(a), 3); time.sleep(0.15); b = r.j(p, "NC.menu()"); return [x for x in b if x not in a]
    def clear(): p.key('Escape'); p.ev('jQuery("#tableSearch").val(""); __JR.runTableSearch(); 1'); time.sleep(0.5)
    td = lambda i, dc: '(NC.td(%d, "%s"))' % (i, dc); th = lambda dc: '#tableHeader th[data-column="%s"]' % dc; N = '__JOURNAL_NOTES'
    for id, i, dc, first, text, rows in (('E-with', 0, N + '__n1a', 'Rows with notes (PI feedback)', '{PI feedback} != empty', [0, 2]), ('E-without', 1, N + '__n1a', 'Rows without notes (PI feedback)', '{PI feedback} = empty', no(0, 2)),
                                         ('E-first', 0, N, 'Rows with notes (Notes)', 'Notes != empty', [0, 2]), ('E-third', 1, N + '__n2b', 'Rows with notes (Internal)', 'Internal != empty', [1])):
        a = items(td(i, dc)); r.rec(id + '-item', a[:1] == [first] and a[1:2] == [first.replace('with ', 'without ') if 'with ' in first else first.replace('without ', 'with ')], a); pick(p, first); r.is_(id, now(), [text, rows]); clear()
    a = items(td(0, '__JOURNAL_BY____notes__n1a')); pick(p, 'Filter to "kim"'); r.is_('E-by', now(), ['{PI feedback last by} = /^(?:kim)$/', [0]]); clear()
    a = items(td(2, '__JOURNAL_ON____notes__n1a')); pick(p, 'On or after ' + TODAY); r.is_('E-on', now(), ['{PI feedback last on} >= ' + TODAY, [0, 2]]); clear()
    # a heading: the item ticked while it holds, picked again it goes; another column's beside it
    a = menu(r, p, th(N + '__n1a')); r.rec('E-head', 'Rows with notes (PI feedback)' in a and 'Rows without notes (PI feedback)' in a and not any('(Notes)' in x or '(Internal)' in x for x in a), a); pick(p, 'Rows with notes (PI'); r.is_('E-head-with', now(), ['{PI feedback} != empty', [0, 2]])
    menu(r, p, th(N + '__n2b')); pick(p, 'Rows without notes (I'); r.is_('E-two', now(), ['{PI feedback} != empty and Internal = empty', [0, 2]]); menu(r, p, th(N)); pick(p, 'Rows without notes (N'); r.is_('E-three', now(), ['{PI feedback} != empty and Internal = empty and Notes = empty', []]); clear()
    p.ev('jQuery("#tableSearch").val("{PI feedback} > 0"); __JR.runTableSearch(); 1'); time.sleep(0.5); menu(r, p, th(N + '__n1a')); t = r.j(p, '[].filter.call(document.querySelectorAll(".pnb-hm-item"), function (e) { return NC.seen(e) && e.getAttribute("aria-checked") === "true"; }).map(NC.txt)'); r.rec('E-tick', [x.lstrip('\u2713 ') for x in t] == ['Rows with notes (PI feedback)'], t)
    pick(p, 'Rows with notes (PI'); r.is_('E-untick', now(), ['', ALL])
    # Alt+click
    b = p.box(td(1, N + '__n2b')); p.move(b[0] + b[2] - 12, b[1] + b[3] / 2)
    r.mouse(p, b[0] + b[2] - 12, b[1] + b[3] / 2, alt=True)
    time.sleep(0.6); r.is_('E-alt', now(), ['Internal != empty', [1]]); r.rec('E-alt-card', not r.j(p, 'NC.card()'), r.j(p, 'NC.card()')); clear()
    # grouping by the second one's writer
    menu(r, p, th('__JOURNAL_BY____notes__n1a')); pick(p, 'Group by this column'); p.until('document.querySelectorAll("#groupedResultsContainer .group-header").length === 3', 5); r.is_('E-group', r.j(p, '[].map.call(document.querySelectorAll("#groupedResultsContainer .group-header"), NC.txt)'), ['[Blank]34', 'kim1', 'lee1'])
    # a column of the data has its name: the filter takes the internal one, and the data's column keeps the plain one
    vo = dict(THREE, journalNotesMore=[dict(MORE[0], label='Status'), MORE[1], GONE]); p = r.open(vo); menu(r, p, th(N + '__n1a')); pick(p, 'Rows with notes (S'); r.is_('E-same-name', now(), ['{__JOURNAL_NOTES__n1a} != empty', [0, 2]]); clear()
    p.ev('jQuery("#tableSearch").val("STATUS != empty"); __JR.runTableSearch(); 1'); time.sleep(0.5); r.is_('E-same-name-data', len(now()[1]), 36)

def s_bulk(r):   # a note on every row shown goes into the first Notes column on the report
    r.seed(); p = r.open(); n = len(r.rows()); p.ev('window.Penumbra.journalBulkAction("addnote", ["2", "for all of them"]); 1'); time.sleep(0.8); r.quiet(p); x = r.rows()[n:]
    r.rec('B-first', [(a['ROW_KEY'], a['NOTE_COL']) for a in x] == [(rk(0), None), (rk(1), None)], x); r.rec('B-asked', '(Notes)' in (r.j(p, 'window.__confirms') or [''])[-1], r.j(p, 'window.__confirms'))
    # the first one off: into the next that is on
    vo = dict(THREE, journalNotesFirstOff=True, journalNotesMore=[dict(MORE[0], off=True), MORE[1], GONE]); r.state(vo); p = r.open(vo, user='lee', state=False); n = len(r.rows()); r.is_('B-off-heads', r.j(p, 'NC.heads()'), [x for x in NAMES if x != 'Notes' and 'PI feedback' not in x])
    p.ev('window.Penumbra.journalBulkAction("addnote", ["4", "into the next"]); 1'); time.sleep(0.8); r.quiet(p); r.is_('B-off', [(a['ROW_KEY'], a['NOTE_COL'], a['NOTE_TEXT']) for a in r.rows()[n:]], [(rk(i), 'n2b', 'into the next') for i in range(4)])
    # ...which is a Shared note: no note for many rows, and the words say which column
    vo = dict(THREE, journalNotesFirstOff=True); r.state(vo); p = r.open(vo, user='lee', state=False); n = len(r.rows())
    p.ev('window.Penumbra.journalBulkAction("addnote", ["4", "over them all"]); 1'); time.sleep(0.8); r.quiet(p); t = p.ev('NC.toast()'); r.rec('B-shared', len(r.rows()) == n and 'The Notes column "PI feedback" is a Shared note' in t, t)

def s_cards(r):   # the rows as cards: a block for each Notes column, its own notes in it, and what is written there goes there
    r.seed(); p = r.open(st={'viewOptions': dict(THREE, cards={})}); p.ev('window.Penumbra.cards.set("cards"); 1'); time.sleep(0.8); r.quiet(p); p.ev('window.Penumbra.cards.setSize && window.Penumbra.cards.setSize("large"); 1'); time.sleep(0.6)
    B = '(function (n) { var c = document.querySelectorAll(".pnb-card")[n]; return c ? [].map.call(c.querySelectorAll(".pnb-card-notes .journal-rownote-inline, .pnb-card-notes .pnb-sharednote"), function (b) { return { key: b.getAttribute("data-pvn-key"), kind: b.classList.contains("pnb-sharednote") ? "shared" : "talk", name: NC.txt(b.querySelector(".journal-rownote-inlinelbl")), text: NC.txt(b.querySelector(".journal-rownote-list")) }; }) : null; })(%d)'
    a = r.j(p, B % 0); r.shot(p, 'nc_cards')
    r.rec('K-blocks', a and [(x['key'], x['name'], x['kind']) for x in a] == [(rk(0), 'Notes', 'talk'), (rk(0, 'n1a'), 'PI feedback', 'shared'), (rk(0, 'n2b'), 'Internal', 'talk')], a)
    r.rec('K-own', a and 'first here' in a[0]['text'] and 'a reply' in a[0]['text'] and 'PI says' not in a[0]['text'] and 'PI says yes' in a[1]['text'] and 'first here' not in a[1]['text'] and 'PI says' not in (a[2]['text'] or ''), a)
    # a click on the title opens the card's details window: the box opens there, in the block of its own column
    IN = '[].map.call(document.querySelectorAll("%s .journal-rownote-inline"), function (b) { return b.getAttribute("data-pvn-key") + (b.classList.contains("is-composing") ? "|open" : ""); })'
    keys = [rk(0), rk(0, 'n1a'), rk(0, 'n2b')]; n = len(r.rows()); p.click('.pnb-card .pnb-card-title'); p.until('document.querySelectorAll("#pnbCardDetails .journal-rownote-inline").length === 3', 4); ks = r.j(p, 'window.Penumbra.cards.noteCard()'); r.is_('K-keys', ks and ks['keys'], keys)
    ok = p.ev('window.Penumbra.cards.addNote("written in the details", NC.nk(0, "n2b"))'); time.sleep(0.4); r.is_('K-opens', r.j(p, IN % '#pnbCardDetails'), keys[:2] + [keys[2] + '|open']); r.shot(p, 'nc_cards_open')
    p.click('#pnbCardDetails .is-composing .journal-rownote-post'); time.sleep(0.9); r.quiet(p); x = r.last(); r.rec('K-post', ok and len(r.rows()) == n + 1 and (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(0), 'n2b', 'written in the details'), x)
    a = r.j(p, B % 0); r.rec('K-after', a and 'written in the details' in a[2]['text'] and 'written in the details' not in a[0]['text'] + a[1]['text'], a)
    p.ev('window.Penumbra.cards.closeDetails(); 1'); time.sleep(0.4)
    # the pencil of a block on the card itself: a Shared note in its own column, a Discussion in its own
    p.click('(document.querySelectorAll(".pnb-card")[1].querySelectorAll(".journal-rownote-inline")[1].querySelector(".journal-rownote-addbtn, .pnb-sharednote-editbtn"))'); time.sleep(0.4)
    r.is_('K-pencil', r.j(p, '[].map.call(document.querySelectorAll(".journal-rownote-inline.is-composing"), function (b) { return b.getAttribute("data-pvn-key"); })'), [rk(1, 'n1a')]); r.type(p, 'agreed'); p.ev('document.querySelector(".journal-rownote-inline.is-composing").scrollIntoView({ block: "center" }); 1'); time.sleep(0.2)   # clear of a message at the bottom of the window
    p.click('.journal-rownote-inline.is-composing .pnb-sharednote-save'); time.sleep(0.9); r.quiet(p); x = r.last()
    r.rec('K-pencil-post', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(1), 'n1a', 'agreed'), x); a = r.j(p, B % 1); r.rec('K-pencil-after', a and 'agreed' in a[1]['text'] and 'agreed' not in a[0]['text'] + a[2]['text'], a)

def s_jump(r):   # a note's row, from the journal window: the card of its own column
    r.seed(); p = r.open(user='lee')
    ok = p.ev('window.Penumbra.revealRowNote(NC.nk(1, "n2b"), {})'); time.sleep(0.8); r.quiet(p); c = r.j(p, 'NC.card()'); r.rec('J-card', c and c['key'] == rk(1, 'n2b') and c['title'] == 'Internal', [ok, c]); p.key('Escape'); time.sleep(0.2)
    ok = p.ev('window.Penumbra.revealRowNote(NC.nk(0, "n3c"), {})'); time.sleep(0.6); c = r.j(p, 'NC.card()'); t = p.ev('NC.toast()'); r.rec('J-gone', not c and 'Old remarks' in t, [ok, c, t])

def wnotes(r, p): return r.j(p, '[].map.call(document.querySelectorAll("#journalNotesList .journal-note"), function (n) { var a = n.querySelector(":scope .journal-note-rowref-t"); return [n.getAttribute("data-note-id"), NC.txt(n.querySelector(".journal-note-body")), a ? NC.txt(a) : ""]; })')
def s_window(r):   # the journal window says which column a note on a row is in; an answer there goes into it
    r.seed(); r.W.ask(do='x', sql="INSERT INTO PENUMBRA_JOURNAL (REPORT_ID, SCOPE, ROW_KEY, NOTE_TEXT, CREATED_BY, NOTE_COL) VALUES (100, 'row', :1, 'of a column nobody knows', 'pat', 'n9z')", b=[rk(3)])
    p = r.open(); p.click('#journalBtn'); p.until('document.querySelectorAll("#journalNotesList .journal-note").length > 3', 15); time.sleep(0.5); a = wnotes(r, p); by = {x[1]: x for x in a}; r.shot(p, 'nc_window')
    tag = lambda t: by.get(t, ['', '', None])[2]
    r.rec('N-tags', [tag(t) for t in ('first here', 'PI says yes', 'internal only', 'kept, not shown', 'of a column nobody knows')] == ['\u2637 Notes · 25401 · Exempt', '\u2637 PI feedback · 25401 · Exempt', '\u2637 Internal · 25402 · Exempt', '\u2637 Old remarks · 25401 · Exempt', '\u2637 a Notes column that was taken off · 25404 · Exempt'], a)
    r.rec('N-id-once', p.ev('document.querySelectorAll("#journalNotesList").length') == 1 and p.ev('document.querySelector("#journalNotesList").closest("#journalLightbox") !== null'), 'the list is the window\'s own')
    n = len(r.rows()); i = by['internal only'][0]; p.click('#journalNotesList .journal-note[data-note-id="%s"] .journal-note-reply-btn' % i); time.sleep(0.3); p.click('#journalNoteText'); r.type(p, 'answered in the window'); r.press(p, '#journalPostBtn', 0.9); x = r.last()
    r.rec('N-reply', len(r.rows()) == n + 1 and (x['ROW_KEY'], x['NOTE_COL'], x['PARENT_ID'], x['NOTE_TEXT']) == (rk(1), 'n2b', i, 'answered in the window'), x)
    p.until('NC.cell(1, "n2b") && NC.cell(1, "n2b")[0] === "2"', 4); r.is_('N-table', r.j(p, 'NC.cell(1, "n2b")'), ['2', 'answered in the window'])
    p.ev('jQuery("#journalSearch").val("internal").trigger("input"); 1'); time.sleep(0.6); s = r.j(p, '[].filter.call(document.querySelectorAll("#journalNotesList .journal-note"), NC.seen).map(function (n) { return n.getAttribute("data-note-id"); })'); r.rec('N-find', i in s and by['first here'][0] not in s and by['PI says yes'][0] not in s, s)

def s_lock(r):   # (2026-12-29, locknote) the journal window offers its lock where the server takes it, and nowhere else: never on a Shared note, neither way
    plain = lambda c, **k: dict({x: v for x, v in c.items() if x not in ('mode', 'off')}, **k); r.state(dict(ONE, journalNotesMore=[plain(c) for c in MORE + [GONE]]))   # every column a Discussion yet
    for n in [(0, '', 'kim', 'first'), (0, '', 'kim', 'first, answered', 1), (0, 'n1a', 'kim', 'second'), (1, 'n2b', 'kim', 'internal'), (0, 'n3c', 'kim', 'taken off'), (2, 'n2b', 'lee', 'by lee')]: r.note(*n)
    r.note(1, 'n1a', 'kim', 'second, private', private=1); r.note(1, '', 'kim', 'first, private', private=1); r.note(3, 'n1a', 'kim', 'of a column nobody knows'); r.W.ask(do='x', sql="UPDATE PENUMBRA_JOURNAL SET NOTE_COL = 'n9z' WHERE NOTE_TEXT = 'of a column nobody knows'", b=[])
    r.note(0, '', 'kim', 'on the report', scope='report', row_key=None); r.note(0, '', 'kim', 'on a pivot row', scope='pivot', row_key='Exempt'); r.note(0, '', 'kim', 'on a chart', scope='chart', row_key='c1')
    def offers(p):   # each card's lock: what its click asks for ('1' private, '0' visible), None: it has none
        p.click('#journalBtn'); p.until('document.querySelectorAll("#journalNotesList .journal-note").length >= 12', 15); time.sleep(0.5)
        return r.j(p, '(function () { var o = {}; document.querySelectorAll("#journalNotesList .journal-note").forEach(function (n) { var b = n.querySelector(".journal-note-priv-btn"); o[NC.txt(n.querySelector(".journal-note-body"))] = b && NC.seen(n) ? b.getAttribute("data-priv") : null; }); return o; })()')
    def takes():   # what the server says to the same question about each note, asked and taken back
        ask = lambda x, v: r.W.ask(do='run', action='set_private', user='kim', body={'action': 'set_private', 'note_id': x['ID'], 'private': int(v), 'reply_ids': [y['ID'] for y in r.rows('PARENT_ID = %s' % x['ID'])]})['j']['status'] == 'success'
        out = {}
        for x in r.rows():
            now = '1' if str(x['IS_PRIVATE'] or '0') == '1' else '0'; want = '10'[int(now)]; out[x['NOTE_TEXT']] = want if not x['PARENT_ID'] and ask(x, want) else None
            if out[x['NOTE_TEXT']]: assert ask(x, now), 'not taken back: ' + x['NOTE_TEXT']
        return out
    never = {'first, answered': None, 'by lee': None}; ever = {'internal': '1', 'taken off': '1', 'of a column nobody knows': '1', 'on the report': '1', 'on a pivot row': '1', 'on a chart': '1'}
    second = dict(never, **ever, **{'first': '1', 'first, private': '0', 'second': None, 'second, private': None})
    first = dict(never, **ever, **{'first': None, 'first, private': None, 'second': '1', 'second, private': '0'})
    neither = dict(never, **ever, **{'first': '1', 'first, private': '0', 'second': '1', 'second, private': '0'})
    more = lambda s: [plain(MORE[0], **s), plain(MORE[1]), plain(GONE, mode='shared', off=True)]
    for name, want, vo in (('second', second, dict(ONE, journalNotesMore=more({'mode': 'shared'}))), ('first', first, dict(ONE, journalNotesMode='shared', journalNotesMore=more({}))), ('off', neither, {'journalEnabled': True, 'journalKeyColumns': KEY, 'journalNotesMode': 'shared', 'journalNotesMore': more({'mode': 'shared'})})):
        p = r.open(vo); r.is_('LK-offers-' + name, offers(p), want); r.is_('LK-takes-' + name, takes(), want)
        if name != 'second': continue
        r.shot(p, 'nc_lock'); card = lambda t: '#journalNotesList .journal-note[data-note-id="%s"]' % r.rows("NOTE_TEXT = '%s'" % t)[0]['ID']
        r.is_('LK-still-said', r.j(p, '(function (n) { return [n.classList.contains("is-private"), !!n.querySelector(".journal-note-author .journal-priv-lock"), NC.txt(n.querySelector(".journal-note-aud"))]; })(document.querySelector(%s))' % json.dumps(card('second, private'))), [True, True, 'Private: you'])
        p.click(card('internal') + ' .journal-note-priv-btn'); time.sleep(0.8); r.quiet(p)
        r.is_('LK-click', [r.rows("NOTE_TEXT = 'internal'")[0]['IS_PRIVATE'], p.ev('document.querySelector(%s).getAttribute("data-priv")' % json.dumps(card('internal') + ' .journal-note-priv-btn'))], ['1', '0'])
        p.click(card('internal') + ' .journal-note-priv-btn'); time.sleep(0.8); r.quiet(p); r.is_('LK-back', r.rows("NOTE_TEXT = 'internal'")[0]['IS_PRIVATE'], '0')

def s_box(r):   # the settings box works on the table at once: off, back, a new one, a name
    r.seed(); p = r.open(user='owner'); X = '#journalNotesDefs .journal-notes-def:nth-child(%d) '
    a = r.j(p, '[].map.call(document.querySelectorAll("#journalNotesDefs .jrc-in"), function (i) { return i.value; })'); r.is_('U-lines', a, ['Notes', 'PI feedback', 'Internal'])
    r.press(p, X % 3 + '.journal-notes-def-remove', 0.6); h = r.j(p, 'NC.heads()'); r.is_('U-off', h, [x for x in NAMES if x != 'Internal']); r.press(p, '.journal-notes-undo', 0.6); r.is_('U-undo', r.j(p, 'NC.heads()'), NAMES); r.is_('U-undo-rows', table(r, p), SEEDED)
    # the first one off: the others stay, with their notes
    r.press(p, X % 1 + '.journal-notes-def-remove', 0.6); r.is_('U-first-off', r.j(p, 'NC.heads()'), [x for x in NAMES if x != 'Notes'])
    r.is_('U-first-off-rows', {i: l for i, l in enumerate(r.j(p, 'NC.all()')) if any(l.values())}, {i: {k: v for k, v in l.items() if k != 'NOTES'} for i, l in SEEDED.items()}); t = r.j(p, 'NC.line(0)'); r.rec('U-first-off-row', 'NOTES' not in t and t['NOTES__n1a'] == 'PI says yes', t)
    vo = r.j(p, '(__JR.buildStateObject() || {}).viewOptions'); r.rec('U-saved', vo.get('journalNotesFirstOff') is True and vo.get('journalRowNotes') is True and [c['key'] for c in vo.get('journalNotesMore') or []] == ['n1a', 'n2b', 'n3c'], vo)
    r.press(p, '.journal-notes-undo', 0.6); r.is_('U-first-back', r.j(p, 'NC.heads()'), NAMES)
    # a name
    p.click(X % 2 + '.jrc-in', 3); r.type(p, 'PI says'); p.key('Enter'); time.sleep(0.6); h = r.j(p, 'NC.heads()'); r.is_('U-name', h, [x.replace('PI feedback', 'PI says') for x in NAMES])
    # the fourth: named, on the table, and the owner's first note goes in before the report is saved
    p.click('#journalAddColBtn'); p.until('document.querySelector(".pnb-hm-item")', 3); time.sleep(0.2); pick(p, 'Notes'); time.sleep(0.8); r.quiet(p); h = r.j(p, 'NC.heads()'); vo = r.j(p, '(__JR.buildStateObject() || {}).viewOptions'); new = [c for c in vo.get('journalNotesMore') or [] if c['key'] not in ('n1a', 'n2b', 'n3c')]
    r.rec('U-fourth', len(new) == 1 and new[0]['label'] in h and h.index(new[0]['label']) == h.index('Internal') + 1, [h, new])
    if new:
        p.key('Escape'); time.sleep(0.2); ck = new[0]['key']; c = r.card(p, 4, ck); r.type(p, 'the very first'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.8); x = r.last(); r.rec('U-fourth-note', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(4), ck, 'the very first'), [x, r.j(p, 'NC.card()')])
    # the saved report, opened again
    p2 = r.open(vo, user='pat'); r.is_('U-again', r.j(p2, 'NC.heads()'), h); r.is_('U-again-rows', table(r, p2), table(r, p))

def s_gone(r):   # taken off while the table is sorted and filtered by it, and a note is being written in it; then Undo: all of it as it was
    r.seed(); p = r.open(user='owner'); X = '#journalNotesDefs .journal-notes-def:nth-child(%d) '; box = lambda: r.j(p, '(NC.card() || {}).box'); top = lambda: p.ev('document.querySelector("#resultsTable").scrollIntoView(); 1')
    def find(q): p.ev('jQuery("#tableSearch").val(%s); Promise.resolve(__JR.runTableSearch()).then(function () { return 1; })' % json.dumps(q)); time.sleep(0.5); return r.j(p, 'NC.shown()')
    r.card(p, 0, 'n2b'); r.type(p, 'half a thought'); p.key('Escape'); time.sleep(0.3); d = p.ev('!!NC.btn(0, "n2b").closest("td").querySelector(".has-draft, .journal-notes-draft") || NC.btn(0, "n2b").className'); r.rec('V-draft', r.card(p, 0, 'n2b')['box'] == 'half a thought', d); p.key('Escape'); time.sleep(0.3)
    p.click('#tableHeader th[data-column="__JOURNAL_NOTES__n2b"]'); time.sleep(0.9); p.click('#tableHeader th[data-column="__JOURNAL_NOTES__n2b"]'); time.sleep(0.9); a = find(''); b = find('Internal > 0'); r.rec('V-before', 1 in (a[0], a[-1]) and b == [1], [a[:3], a[-3:], b])
    r.press(p, X % 3 + '.journal-notes-def-remove', 0.9); h = r.j(p, 'NC.heads()'); m = p.ev('NC.toast()'); s = r.j(p, 'NC.shown()'); r.rec('V-off', h == [x for x in NAMES if x != 'Internal'], [h, s, m, p.ev('jQuery("#tableSearch").val()')])
    c = find(''); r.is_('V-off-all', sorted(c), list(range(36)))   # every row, once
    r.press(p, '.journal-notes-undo', 0.9); r.is_('V-back', r.j(p, 'NC.heads()'), NAMES); r.is_('V-back-find', find('Internal > 0'), [1]); find(''); r.is_('V-back-rows', table(r, p), SEEDED)
    # another name in between: the draft is the column's, not the name's
    p.click(X % 3 + '.jrc-in', 3); r.type(p, 'Staff'); p.key('Enter'); time.sleep(0.6); top(); time.sleep(0.2); c = r.card(p, 0, 'n2b'); r.rec('V-draft-back', c['title'] == 'Staff' and c['box'] == 'half a thought', c)
    # an open card goes with its column, and what is in its box stays the row's draft
    r.type(p, ', and more'); r.press(p, X % 3 + '.journal-notes-def-remove', 0.8); r.rec('V-card-gone', r.j(p, 'NC.card()') is None and not r.calls('add'), r.j(p, 'NC.card()')); r.press(p, '.journal-notes-undo', 0.8); top(); time.sleep(0.2); c = r.card(p, 0, 'n2b'); r.rec('V-draft-kept', c['box'] == 'half a thought, and more', c)
    # saved without it, still sorted by it: the next one who opens the report has every row and no word of it
    p.key('Escape'); time.sleep(0.3); r.press(p, X % 3 + '.journal-notes-def-remove', 0.8); o = r.j(p, '__JR.buildStateObject()'); q = r.open(o['viewOptions'], user='pat', st={'sortCriteria': o.get('sortCriteria') or []}); a = r.j(q, 'NC.shown()'); h = r.j(q, 'NC.heads()'); r.rec('V-off-saved', h == [x for x in NAMES if x != 'Internal'] and sorted(a) == list(range(36)), [h, a[:4], o.get('sortCriteria')])

def s_keys(r):   # by keyboard alone: Enter on a column's icon, a note, Esc: back on that icon; Tab goes to the next column's
    r.seed(); p = r.open(); at = lambda: r.j(p, '(function () { var a = document.activeElement, b = a && a.closest(".journal-notes-btn"); return b ? b.getAttribute("data-row-key") : (a && (a.className || a.tagName)); })()')
    p.ev('NC.btn(1, "n1a").focus(); 1'); p.key('Enter'); p.until('NC.card() && NC.card().key === NC.nk(1, "n1a")', 5); time.sleep(0.4); c = r.j(p, 'NC.card()'); r.rec('Y1-opens', c and c['title'] == 'PI feedback' and c['shared'], [c, at()])
    p.key('Escape'); time.sleep(0.4); a = r.j(p, 'NC.card()'); p.key('Escape'); time.sleep(0.4); r.is_('Y1-esc', [a and a['box'], r.j(p, 'NC.card()'), at()], [None, None, rk(1, 'n1a')])   # a Shared note's box first, then the card
    p.ev('NC.btn(1, "").focus(); 1'); p.key('Tab'); a = [at()]; p.key('Tab'); a.append(at()); r.is_('Y1-tab', a, [rk(1, 'n1a'), rk(1, 'n2b')])
    p.key('Enter'); p.until('NC.card() && NC.card().key === NC.nk(1, "n2b")', 5); time.sleep(0.4); p.ev('(function () { var b = document.querySelector(".journal-pvnote-card .journal-rownote-input"); b.focus(); })(); 1'); r.type(p, 'by keys')
    for t in ('keyDown', 'keyUp'): p.call('Input.dispatchKeyEvent', {'type': t, 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13, 'modifiers': 2})   # Ctrl+Enter
    time.sleep(0.9); r.quiet(p); x = r.last()
    r.rec('Y1-post', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(1), 'n2b', 'by keys'), x); p.key('Escape'); time.sleep(0.5); r.is_('Y1-esc2', [r.j(p, 'NC.card()'), at()], [None, rk(1, 'n2b')])

def s_second(r):   # the first one taken off, another on: what goes by "the Notes column" goes by that one
    vo = dict(THREE, journalNotesFirstOff=True, journalNotesMore=[dict(MORE[0], off=True), MORE[1], GONE]); r.seed(); p = r.open(vo, user='kim'); note = lambda m: [x for x in m if 'note' in x.lower()]
    r.is_('Y2-heads', r.j(p, 'NC.heads()'), [x for x in NAMES if x != 'Notes' and 'PI feedback' not in x]); b = r.j(p, '[NC.btn(0, "n2b").title, NC.btn(1, "n2b").title]'); r.is_('Y2-says', b, ['Add a note about this row (Internal)', '1 note on this row (Internal) - click to view. Newest: internal only'])
    a = note(menu(r, p, '(NC.td(1, "2"))')); pick(p, a[0]); r.quiet(p); c = r.j(p, 'NC.card()'); r.rec('Y2-menu', a == ['Notes for this row (Internal)...'] and c and c['key'] == rk(1, 'n2b'), [a, c]); p.key('Escape'); time.sleep(0.3)
    sq = lambda w: p.ev('(function () { var s = document.getElementById("ncSq") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "ncSq" })); s.textContent = %s; return 1; })()' % json.dumps(
        ', '.join('#resultsTable > %s > tr > %s[data-column="__JOURNAL_NOTES__n2b"]' % x for x in (('thead', 'th'), ('tbody', 'td'))) + ' { box-sizing: border-box !important; width: %dpx !important; min-width: %dpx !important; max-width: %dpx !important; }' % (w, w, w)))
    see = 'NC.btn(1, "n2b").querySelector(".journal-notes-preview")'; js = '(function () { var e = %s; return getComputedStyle(e).visibility === "visible" && e.offsetHeight > 0; })()' % see; sq(300); p.until(js, 6); time.sleep(0.3); a = r.j(p, js); sq(48); p.until('!' + js, 6); time.sleep(0.3); r.is_('Y2-narrow', [a, r.j(p, js)], [True, False])
    for i, q, want in (('Y2-word', 'internal only', [1]), ('Y2-first', 'first here', []), ('Y2-name', 'Internal != empty', [1])):
        p.ev('jQuery("#tableSearch").val(%s); Promise.resolve(__JR.runTableSearch()).then(function () { return 1; })' % json.dumps(q)); time.sleep(0.4); r.is_(i, r.j(p, 'NC.shown()'), want)

def s_lines(r):   # one of two goes out: in every copy and download the cells stay under their own headings, the totals row's too; flat and grouped
    r.seed(); XL = 'new Promise(function (ok) { if (window.ExcelJS) return ok(1); var s = document.createElement("script"); s.src = "exceljs.min.js"; s.onload = function () { ok(1); }; document.head.appendChild(s); })'
    look = r"""(async function (g) { var o = {}, el = function (h) { var d = document.createElement('div'); d.innerHTML = h; return d; }, uniq = function (a) { return a.filter(function (n, i) { return a.indexOf(n) === i; }); };
      var grid = function (t) { return uniq([].map.call(t.rows, function (tr) { return [].reduce.call(tr.cells, function (n, c) { return n + c.colSpan; }, 0); })); };
      var csv = __JR.getExportData('csv').content.replace(/"(?:[^"]|"")*"/g, 'q').split('\n').filter(function (l) { return l.trim(); }); o.csv = [uniq(csv.map(function (l) { return l.split(',').length; })), csv[0].trim().split(',')];
      [['html', __JR.getExportData('html', { allPages: true }).content], ['wysiwyg', __JR.generateWysiwygHtml(jQuery(g ? '#groupedResultsContainer' : '#resultsTable'), g)]].forEach(function (k) { var d = el(String(k[1])), t = [].filter.call(d.querySelectorAll('table'), function (t) { return !t.querySelector('table') && /25401/.test(t.textContent); })[0];
        if (!t) { o[k[0]] = String(k[1]).slice(0, 300); return; } var rs = [].slice.call(t.rows), h = rs.filter(function (x) { return /PI feedback/.test(x.textContent); })[0], b = rs.filter(function (x) { return /25401/.test(x.textContent); })[0]; o[k[0]] = [grid(t), h && [].map.call(h.cells, NC.txt), [].map.call(b.cells, NC.txt), [].map.call(rs[rs.length - 1].cells, NC.txt), d.textContent.indexOf('internal only')]; });
      try { await XLP; var w = await __JR.createXlsxWorkbook(false, {}), S = [], all = ''; (w.worksheets || w.workbook.worksheets).forEach(function (ws) { ws.getSheetValues().forEach(function (v) { if (!v) return; var a = v.slice(1).map(function (c) { return c == null ? '' : typeof c === 'object' ? String(c.richText ? c.richText.map(function (t) { return t.text; }).join('') : c.text != null ? c.text : c.result != null ? c.result : c) : String(c); }); all += a.join('|') + '\n'; S.push(a); }); });
        var i = S.findIndex(function (a) { return a.indexOf('PI feedback') >= 0; }), n = S.findIndex(function (a) { return a.indexOf('25401') >= 0; }); o.xlsx = [i < 0 ? null : S[i], n < 0 ? null : S[n], S[S.length - 1], all.indexOf('internal only')]; } catch (e) { o.xlsx = String(e && e.stack || e).slice(0, 300); }
      return JSON.stringify(o); })""".replace('XLP', XL)
    for tag, st in (('flat', {'visibleColumns': [0, 1, 2, 5]}), ('grouped', {'groupBy': 'STATUS', 'visibleColumns': [4, 0, 1, 2, 5], 'groupStartDepth': 3})):
        p = r.open(st=st); time.sleep(0.6); o = json.loads(p.ev(look + ('(%s)' % ('true' if tag == 'grouped' else 'false')))); r.shot(p, 'nc_lines_' + tag)
        w, h = o['csv']; r.rec('Y3-csv-' + tag, len(w) == 1 and w[0] == len(h) and 'PI feedback' in h and 'Notes' in h and 'Internal' not in h, o['csv'])
        def under(h, b, n): return b[h.index(n)] if n in h and h.index(n) < len(b) else None
        for k in ('html', 'wysiwyg'):
            v = o[k]; r.rec('Y3-%s-%s' % (k, tag), isinstance(v, list) and len(v[0]) == 1 and v[4] == -1 and 'Internal' not in v[1] and under(v[1], v[2], 'PI feedback') == 'PI says yes' and under(v[1], v[2], 'PROTOCOL NO.') == '25401' and under(v[1], v[2], 'AMOUNT') == '$1037.00' and '$' in (under(v[1], v[3], 'AMOUNT') or ''), v)
        v = o['xlsx']; r.rec('Y3-xlsx-' + tag, isinstance(v, list) and v[3] == -1 and 'Internal' not in v[0] and under(v[0], v[1], 'PI feedback') == 'PI says yes' and under(v[0], v[1], 'PROTOCOL NO.') == '25401' and '1037' in (under(v[0], v[1], 'AMOUNT') or '').replace(',', ''), v)

def s_list(r):   # the Saved Reports list (js/penumbra_repository.js): a report's grouping, sorting and Journal line name each column as that report does
    p = r.open(ONE); src = p.ev('fetch("penumbra_repository.js").then(function (q) { return q.text(); })').replace('\r\n', '\n'); cut = lambda a, b: src[src.index(a):src.index(b, src.index(a))]
    code = cut('    function notesColsOf(vo, all)', '\n') + '\n' + cut('    function colShown(s, col) {', '\n    }\n') + '\n    }\n'
    ask = lambda vo, cols: r.j(p, '(function () { %s return %s.map(function (c) { return colShown({ viewOptions: %s }, c); }); })()' % (code, json.dumps(cols), json.dumps(vo)))
    c = ['__JOURNAL_NOTES', '__JOURNAL_BY____notes', '__JOURNAL_ON____notes', '__JOURNAL_NOTES__n1a', '__JOURNAL_BY____notes__n1a', '__JOURNAL_ON____notes__n1a', '__journal_notes__n2b', '__JOURNAL_NOTES__nzz', '__JOURNAL_ON____notes__nzz', '__JOURNAL_TOGGLE__toggle1', 'TITLE', 'APPROVAL DATE:ym']
    r.is_('V2-names', ask(THREE, c + ['__JOURNAL_ON____notes:ym', '__JOURNAL_ON____notes__n1a:ym']), ['Notes', 'Last note by', 'Last note on', 'PI feedback', 'PI feedback last by', 'PI feedback last on', 'Internal', 'a removed column', 'a removed column', 'Done', 'TITLE', 'APPROVAL DATE:ym', 'Last note on:ym', 'PI feedback last on:ym'])
    r.is_('V2-one', ask(ONE, c[:4]), ['Notes', 'Last note by', 'Last note on', 'a removed column'])
    # taken off, the column still has its name in what was saved; and a first one with a name of its own
    r.is_('V2-off', ask(dict(THREE, journalNotesLabel='Follow-up', journalNotesFirstOff=True, journalNotesMore=[dict(MORE[0], off=True), MORE[1]]), c[:6]), ['Follow-up', 'Follow-up last by', 'Follow-up last on', 'PI feedback', 'PI feedback last by', 'PI feedback last on'])

def s_refused(r):   # taken off while someone writes in it: the server says no, and the text is still there
    r.seed(); p = r.open(); r.card(p, 1, 'n2b'); r.type(p, 'too late'); r.state(dict(THREE, journalNotesMore=[MORE[0], dict(MORE[1], off=True), GONE])); n = len(r.rows())
    r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.8); c = r.j(p, 'NC.card()'); r.rec('R-said', len(r.rows()) == n and c and c['box'] == 'too late' and 'taken off' in (c['status'] or ''), c)
    r.shot(p, 'nc_refused')

def s_news(r):   # someone else's notes: read again on the way back to the tab, each into its own column
    r.seed(); p = r.open(); r.note(1, 'n2b', 'lee', 'while you were away'); r.note(4, 'n1a', 'pat', 'also new'); n = len(r.calls('row_notes'))
    p.ev('window._penumbraRowNotesAt = Date.now() - 600000; window.dispatchEvent(new Event("focus")); 1'); p.until('NC.cell(1, "n2b")[0] === "2"', 6); time.sleep(0.3); want = dict(SEEDED); want[1] = line(NOTES__n2b='2while you were away'); want[4] = line(**pi('also new', 'pat'))
    r.rec('V-news', table(r, p) == want and len(r.calls('row_notes')) == n + 1 and r.calls('notes_version'), [table(r, p), len(r.calls('row_notes')) - n])
    # a card reads its own row and column when it opens
    r.note(5, 'n2b', 'lee', 'just now'); p.key('Escape'); c = r.card(p, 5, 'n2b'); p.until('NC.card() && NC.card().notes.length === 1', 5); c = r.j(p, 'NC.card()'); q = r.calls('row_notes_one')[-1]['get']
    r.rec('V-one', [x['text'] for x in c['notes']] == ['just now'] and q['row_key'] == rk(5, 'n2b'), [c, q])

def s_files(r):   # a file from the Files tab: onto a row, into the Notes column picked for it
    r.seed(); p = r.open(); p.click('#journalBtn'); p.until('document.querySelectorAll("#journalNotesList .journal-note").length > 3', 15); time.sleep(0.5)
    p.click('#journalTabBtnFiles'); p.until('NC.seen(document.getElementById("jfAddBtn"))', 8); time.sleep(0.4)
    def add(name): p.ev('(function () { var d = new DataTransfer(); d.items.add(new File(["%%PDF-1.4 " + %s], %s, { type: "application/pdf" })); var i = document.getElementById("jfAddFile"); i.files = d.files; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()' % (json.dumps(name), json.dumps(name))); time.sleep(0.6)
    add('for the pi.pdf'); p.click('.jf-add .jf-a-row'); r.type(p, '25403'); time.sleep(0.6); r.shot(p, 'nc_files0'); p.click('.jf-add .jf-a-rows [role="option"]'); time.sleep(0.5)
    o = r.j(p, '[].map.call(document.querySelectorAll(".jf-add .jf-a-col option"), function (o) { return [o.value, o.textContent, o.selected]; })'); r.is_('A-cols', o, [['', 'Notes', True], ['n1a', 'PI feedback', False], ['n2b', 'Internal', False]]); r.shot(p, 'nc_files')
    p.ev('(function () { var s = document.querySelector(".jf-add .jf-a-col"); s.value = "n2b"; s.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()'); n = len(r.rows()); r.press(p, '.jf-add .jf-a-go', 1.2); x = r.last()
    r.rec('A-post', len(r.rows()) == n + 1 and (x['ROW_KEY'][:5], x['NOTE_COL'], x['ATTACH_NAME']) == ('25403', 'n2b', 'for the pi.pdf'), [x, p.ev('NC.txt(document.querySelector(".jf-add"))')])

def s_one(r):   # a report with the one Notes column it always had: the same names, the same requests, no name said
    r.seed(dict(ONE, journalNotesWho=True), [n for n in NOTES if n[1] == '']); p = r.open(dict(ONE, journalNotesWho=True))
    r.is_('L-heads', r.j(p, 'NC.heads()'), ['#', 'Notes', 'Last note by'] + NAMES[-5:]); b = r.j(p, '[NC.btn(0, "").title, NC.btn(1, "").title]'); r.is_('L-says', b, ['2 notes on this row - click to view. Newest: a reply to it', 'Add a note about this row'])
    a = [x for x in menu(r, p, '(NC.td(0, "2"))') if 'note' in x.lower()]; r.is_('L-menu', a, ['Notes for this row...']); p.key('Escape'); time.sleep(0.2)
    c = r.card(p, 1, ''); r.type(p, 'as ever'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); q = r.calls('add')[-1]['body']; r.rec('L-post', c['title'] == 'Notes' and q['row_key'] == rk(1) and 'note_col' not in q and r.last()['NOTE_COL'] is None, [c, q])

def s_nocol(r):   # the table has no NOTE_COL yet: the one Notes column works as ever, a second one waits and says so
    r.W.ask(do='col', on=False); r.seed(ONE, [n for n in NOTES if n[1] == '']); vo = dict(ONE, journalNotesExport=True); p = r.open(vo, user='owner', set={'__COLSREADY': False}); r.is_('Q-heads', r.j(p, 'NC.heads()'), ['#', 'Notes'] + NAMES[-5:])
    r.is_('Q-rows', [r.j(p, 'NC.cell(%d, "")' % i) for i in (0, 1, 2)], [['2', 'a reply to it'], ['', ''], ['1', 'third row, first column']])
    r.card(p, 1, ''); r.type(p, 'without it'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.6); x = r.last(); r.rec('Q-post', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(1), None, 'without it'), x); p.key('Escape'); time.sleep(0.2)
    # ...and as a Shared note: written, then changed by somebody else
    vo = dict(ONE, journalNotesMode='shared'); r.state(vo); q = r.open(vo, user='pat', set={'__COLSREADY': False}, state=False); r.card(q, 3, ''); r.type(q, 'one for all'); r.press(q, '.journal-pvnote-card .pnb-sharednote-save', 0.8); x = r.last(); r.rec('Q-shared', (x['ROW_KEY'], x['NOTE_COL'], x['NOTE_TEXT']) == (rk(3), None, 'one for all'), [x, r.j(q, 'NC.card()')])
    q = r.open(vo, user='lee', set={'__COLSREADY': False}, state=False); r.card(q, 3, ''); q.click('.journal-pvnote-card .pnb-sharednote-editbtn'); time.sleep(0.3); r.type(q, ', and more'); r.press(q, '.journal-pvnote-card .pnb-sharednote-save', 0.8); y = r.last(); r.rec('Q-shared-edit', y['ID'] == x['ID'] and 'and more' in y['NOTE_TEXT'], [y, r.j(q, 'NC.card()')]); r.state(ONE)
    # the box: one on the report, a second one is not to be had, and why
    r.press(p, '#journalAddColBtn', 0.1); p.until('document.querySelector(".pnb-hm-item")', 3); time.sleep(0.2); pick(p, 'Notes'); time.sleep(0.8); r.quiet(p); h = r.j(p, 'NC.heads()'); t = p.ev('NC.toast()'); 
    r.rec('Q-second', h == ['#', 'Notes'] + NAMES[-5:] and r.j(p, 'document.querySelectorAll("#journalNotesDefs .journal-notes-def").length') == 1, [h, t]); r.shot(p, 'nc_nocol'); t = p.ev('NC.txt(document.getElementById("journalToggleStatus"))'); r.rec('Q-second-why', t.startswith('A second Notes column needs an update to the journal tables first'), t)
    # a report that was saved with three all the same (a restored copy, say): what is written in another one is refused with words, and kept in the box
    q = r.open(THREE, user='kim'); r.rec('Q-three', [x for x in r.j(q, 'NC.heads()') if x in ('Notes', 'PI feedback', 'Internal')] == ['Notes', 'PI feedback', 'Internal'], r.j(q, 'NC.heads()')); r.is_('Q-three-rows', r.j(q, 'NC.line(0)')['NOTES'], '2a reply to it')
    n = len(r.rows()); r.card(q, 2, 'n2b'); r.type(q, 'not lost'); r.press(q, '.journal-pvnote-card .journal-rownote-post', 0.8); c = r.j(q, 'NC.card()'); r.rec('Q-refused', len(r.rows()) == n and c and c['box'] == 'not lost' and c['status'], c)
    r.is_('Q-warn', [c for c in r.W.calls if c.get('thrown') or c.get('warn')], [])

def s_rules(r):   # highlight rules on each Notes column, on its own notes: its cell, the whole row, by its name, an old one of it, its count
    F = lambda i, w, bg, row=False: {'id': i, 'w': w, 'css': 'background-color: ' + bg, 'row': row}
    vo = dict(THREE, journalNotesMore=[dict(MORE[0], oldLabels=['Feedback'])] + MORE[1:] + [GONE]); r.seed(vo)
    p = r.open(vo, st={'columnHighlights': {'__JOURNAL_NOTES': [F('r0', 'NOTES = "a reply"', 'rgb(1, 200, 1)')], '__JOURNAL_NOTES__N1A': [F('r2', 'FEEDBACK = "says no"', 'rgb(250, 5, 5)'), F('r1', 'PI FEEDBACK != empty', 'rgb(250, 200, 3)')], '__JOURNAL_NOTES__N2B': [F('r3', 'INTERNAL > 0', 'rgb(4, 4, 250)', True)]}}); time.sleep(0.9)
    lit = lambda: r.j(p, '(function () { var o = {}; NC.rows().forEach(function (tr) { var k = NC.rowKey(tr), i = window.__rowsFixture.findIndex(function (x) { return window.__keyOf(x) === k; }); [tr].concat([].slice.call(tr.children)).forEach(function (td) { var b = getComputedStyle(td).backgroundColor, a = td === tr ? "2" : td.getAttribute("data-column"), m = /^rgb\\((1, 200, 1|250, 200, 3|250, 5, 5|4, 4, 250)\\)$/.exec(b);'
                         ' if (m && (/^__JOURNAL_NOTES/.test(a) || a === "2")) { var c = a.replace("__JOURNAL_", ""); (o[i] = o[i] || {})[c] = { "1": "green", "250": m[1] === "250, 5, 5" ? "red" : "amber", "4": "blue" }[m[1].split(",")[0]]; } }); }); return o; })()')
    blue = {'2': 'blue'};   # ('2': the row itself)
    r.is_('H-lit', lit(), {'0': {'NOTES': 'green', 'NOTES__n1a': 'amber'}, '1': blue, '2': {'NOTES__n1a': 'red'}}); r.shot(p, 'nc_rules')
    r.card(p, 4, 'n2b'); r.type(p, 'now one here'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 1.0); p.key('Escape'); time.sleep(0.5); a = lit(); r.is_('H-new', a.get('4'), blue)
    # the editor of a heading's cog names its own column
    p.ev('window.Penumbra.headerMenu.openColOpts(document.querySelector(\'#tableHeader th[data-column="__JOURNAL_NOTES__n2b"]\'), "__JOURNAL_NOTES__n2b", "Internal", false, null); 1'); time.sleep(0.4); t = p.ev('NC.txt(document.querySelector(".sp-sumtype-menu.pnb-colopt"))'); r.shot(p, 'nc_rules_cog')
    p.click('.sp-sumtype-menu.pnb-colopt [data-co="hl-add"]'); time.sleep(0.4); o = r.j(p, '[].map.call(document.querySelectorAll(".pnb-hl-ed [data-co=\\"hl-op\\"] option"), function (o) { return o.value; })'); r.rec('H-cog', o == ['hasnotes', 'nonotes', 'mentions', 'morethan', 'always'], [t, o])
    p.ev('(function () { var s = document.querySelector(".pnb-hl-ed [data-co=\\"hl-op\\"]"); s.value = "nonotes"; s.dispatchEvent(new Event("change", { bubbles: true })); })(); 1'); time.sleep(0.8); p.ev('(function () { var d = document.querySelector(".pnb-hl-ed [data-co=\\"hl-done\\"]"); if (d) d.click(); })(); 1'); time.sleep(0.4)
    time.sleep(0.8); t = p.ev('NC.txt(document.querySelector(".sp-sumtype-menu.pnb-colopt [data-sec=\\"highlight\\"]"))'); a = r.j(p, '[0, 1, 2, 4].map(function (i) { var c = getComputedStyle(NC.td(i, "__JOURNAL_NOTES__n2b")); return c.backgroundColor + c.color; })'); r.rec('H-own', a[0] == a[2] and a[0] != a[3] and a[1] == a[3], [t, a]); r.shot(p, 'nc_rules_own')

def s_pivot(r):   # a pivot: rows by a Notes column's writer, and a pivot row's own note, which is in no column
    r.seed(); PV = {'v': 2, 'rows': ['PROTOCOL TYPE'], 'cols': [], 'vals': 'TITLE', 'agg': ['count'], 'aggLabels': ['Rows'], 'aggColOverrides': ['TITLE'], 'aggFilters': None, 'aggFormulas': None, 'rowLayout': 'nested', 'colLayout': 'nested', 'sortOrder': 'asc', 'colSortOrder': 'asc',
        'stickyColCount': 1, 'totalColAggs': None, 'totalRowAggs': None, 'totalRowAggLabels': None, 'totalRowAggBaseIdx': None, 'rankN': None, 'rankDir': None, 'rankAgg': None, 'rankOther': True, 'rankScope': None, 'noBreakdown': False, 'startExpanded': True, 'hideEmpty': False}
    p = r.open(st={'pivot': PV}); p.until('document.getElementById("pivotResultTable")', 8); time.sleep(0.5); T = '[].map.call(document.querySelectorAll("#pivotResultTable > tbody > tr"), NC.txt)'; a = r.j(p, T); r.shot(p, 'nc_pivot')
    r.rec('I-rows', len(a) == 3 and all(any(x in y for y in a) for x in ('Exempt', 'Expedited', 'Amendment/Renewal')), a)
    n = len(r.rows()); p.click('#pivotResultTable .journal-pvnote-btn'); time.sleep(0.4); c = r.j(p, 'NC.card()'); r.rec('I-card', c and '\u2405' not in (c['key'] or '') and c['title'] == 'Notes' and not c['shared'], c)
    r.type(p, 'about the whole row'); r.press(p, '.journal-pvnote-card .journal-rownote-post', 0.7); x = r.last(); r.rec('I-post', len(r.rows()) == n + 1 and (x['SCOPE'], x['NOTE_COL'], x['NOTE_TEXT']) == ('pivot', None, 'about the whole row'), x); p.key('Escape'); time.sleep(0.3)
    # counted per column in a value's filter: 'Internal > 0' counts the rows with a note in that one
    PV2 = dict(PV, agg=['count', 'count', 'count'], aggLabels=['Rows', 'With an internal note', 'PI said'], aggColOverrides=['TITLE', 'TITLE', 'TITLE'], aggFilters=['', 'Internal > 0', 'PI feedback != empty'])
    q = r.open(st={'pivot': PV2}); q.until('document.getElementById("pivotResultTable")', 8); time.sleep(0.6); a = [x.replace('\u2212', '') for x in r.j(q, T)]; r.rec('I-filters', [x for x in a if x.startswith('Exempt')] == ['Exempt1812'], a); r.shot(q, 'nc_pivot2')

def s_actions(r):   # Quick actions: a row for each Notes column of the selected row, the active cell's own alone; the settings of each
    r.seed(); p = r.open(user='owner'); p.ev('(function () { window.toggleConsole = window.toggleConsole || function () {}; ["penumbra_palette.js"].forEach(function (n) { var s = document.createElement("script"); s.src = n; document.head.appendChild(s); }); })(); 1')
    if not p.until('window.PenumbraPalette && window.PenumbraPalette.open', 8): r.rec('T-up', False, 'no Quick actions'); return
    ask = lambda q: (p.ev('window.PenumbraPalette.open(%s); 1' % json.dumps(q)), time.sleep(0.5), r.j(p, 'window.PenumbraPalette.rows().map(function (x) { return x.text; })'))[2]
    p.ev('window.Penumbra.cellSel.activate(NC.td(1, "2")); 1'); a = ask('note: hello'); r.is_('T-row', [x for x in a if not x.startswith('Filter')], ['Add a note to this row (Notes)', "Write this row's note (PI feedback)", 'Notes for this row (Internal)']); r.shot(p, 'nc_actions')
    p.ev('window.PenumbraPalette.select(%d); 1' % a.index('Notes for this row (Internal)')); time.sleep(0.1); p.key('Enter'); time.sleep(0.7); r.quiet(p); c = r.j(p, 'NC.card()'); r.rec('T-opens', c and c['key'] == rk(1, 'n2b') and c['box'] == 'hello', c); p.key('Escape'); p.key('Escape'); time.sleep(0.3)
    p.ev('window.Penumbra.cellSel.activate(NC.td(2, "__JOURNAL_NOTES__n1a")); 1'); a = ask('note: again'); r.is_('T-cell', [x for x in a if not x.startswith('Filter')], ["Edit this row's note (PI feedback)"]); p.ev('window.PenumbraPalette.close(); 1')
    a = ask('include notes'); r.rec('T-settings', sum('Include notes in downloads and emails' in x for x in a) == 3 and all(any('Include notes in downloads and emails: ' + n in x for x in a) for n in ('Notes', 'PI feedback', 'Internal')), a); p.ev('window.PenumbraPalette.close(); 1')

def s_narrow(r):   # a column too narrow for its notes shows the icon and count alone; the ones beside it go on showing theirs
    r.seed(); p = r.open(); r.note(0, 'n2b', 'lee', 'internal, on the first row'); p.ev('window.Penumbra.loadJournalRowNotes(); 1'); p.until('NC.cell(0, "n2b")[0] === "1"', 5); r.quiet(p)
    def squeeze(id, want, **w):   # by the column's key ('first': the first), in pixels
        css = ''.join('#resultsTable > thead > tr > th[data-column="%s"], #resultsTable > tbody > tr > td[data-column="%s"] { box-sizing: border-box !important; width: %dpx !important; min-width: %dpx !important; max-width: %dpx !important; }' % ((c, c) + (x,) * 3)
                      for c, x in (('__JOURNAL_NOTES' + ('' if k == 'first' else '__' + k), x) for k, x in w.items()))
        p.ev('(function () { var s = document.getElementById("ncSq") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "ncSq" })); s.textContent = %s; return 1; })()' % json.dumps(css))
        js = '["", "n1a", "n2b"].map(function (k) { var e = NC.btn(0, k).querySelector(".journal-notes-preview"); return getComputedStyle(e).visibility === "visible" && e.offsetHeight > 0; })'
        p.until('JSON.stringify(%s) === %s' % (js, json.dumps(json.dumps(want, separators=(',', ':')))), 8); time.sleep(0.3); r.is_(id, r.j(p, js), want)
    squeeze('Y-wide', [True, True, True], first=300, n1a=300, n2b=300); squeeze('Y-narrow', [True, False, True], first=300, n1a=48, n2b=300); squeeze('Y-narrow-first', [False, True, True], first=48, n1a=300, n2b=300)
    squeeze('Y-narrow-two', [True, False, False], first=300, n1a=48, n2b=48); squeeze('Y-back', [True, True, True], first=300, n1a=300, n2b=300)

def s_twin(r):   # the page's reader of a report's Notes columns and the server's: the same answers to 3,000 odd settings
    import subprocess
    a = subprocess.run(bench.PHP + [os.path.join(HERE, 'twin.php'), r.W.app], capture_output=True, timeout=120).stdout; open(os.path.join(r.lab.stage, 'twin.json'), 'wb').write(a); p = r.open(ONE)
    x = json.loads(p.ev('fetch("twin.json").then(function (q) { return q.json(); }).then(function (D) { var J = window.__JR, n = { cols: 0, clean: 0, names: 0 }, bad = { cols: [], clean: [], names: [] };'
        ' var same = function (k, a, b, d) { n[k]++; if (JSON.stringify(a) !== JSON.stringify(b)) bad[k].push([JSON.stringify(d.vo || d.label).slice(0, 300), a, b]); };'
        ' var ord = function (l) { return l.map(function (c) { return [c.key, c.label, !!c.shared, !!c.out, !!c.who, !!c.when, !!c.off, c.old]; }); };'
        ' D.forEach(function (d) { if (d.label !== undefined) { var w = J.penumbraNotesWhoNames(d.label); same("names", [w.by, w.on], [d.who.by, d.who.on], d); return; }'
        ' same("cols", [ord(J.penumbraNotesColsOf(d.vo)), ord(J.penumbraNotesColsOf(d.vo, true))], [ord(d.cols), ord(d.all)], d);'
        ' if (d.vo.journalRowNotes) { var v = JSON.parse(JSON.stringify(d.vo)); v.journalNotesMore = J.penumbraCleanNotesMore(d.vo.journalNotesMore); v.journalNotesFirstOff = d.all[0].off; same("clean", ord(J.penumbraNotesColsOf(v)), ord(d.cols), d); } });'
        ' return JSON.stringify([n, { cols: bad.cols.length, clean: bad.clean.length, names: bad.names.length }, bad.cols.slice(0, 1).concat(bad.clean.slice(0, 1), bad.names.slice(0, 1))]); })'))
    r.rec('Y-columns', x[0]['cols'] == 3000 and x[1]['cols'] == 0, x); r.rec('Y-cleaned', x[0]['clean'] > 1500 and x[1]['clean'] == 0, x); r.rec('Y-names', x[0]['names'] == 6 and x[1]['names'] == 0, x)

def s_ids(r):   # no ID of the journal's twice in the page: the box and the journal window stand in it together (the box's list once took the window's)
    h = open(os.path.join(APP, 'index.php'), encoding='utf-8', errors='replace').read(); a = re.findall(r'\bid="(journal[\w-]*)"', h); r.rec('Z-ids', len(a) > 40 and len(a) == len(set(a)), [x for x in sorted(set(a)) if a.count(x) > 1] or len(a))

SCENARIOS = {k[2:]: v for k, v in list(globals().items()) if k.startswith('s_') and callable(v)}
EXPECT = 214   # how many checks a whole run has
