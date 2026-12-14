# The cases of the second round, its second half (2026-12-08, linkfix3): row limits, layouts, saves, visits, dashboards' filters, copied links
from cases import *
from cases_two import N, view, PIV, BAR, SNAPS, go
import cases_two

# ---- 3. a filter on a report whose row limit cut the rows ----------------------------------------------------------------------------------
NIL = 'search=V_ID%20%3D%20//NOSUCH//'
CUT = 'Only the first 200 rows of this report were searched.'
ALL = 'Clear the filter to see all 200 rows again, or adjust it.'
OFFB = V('(a => a && [a.textContent.trim(), a.getAttribute("href")])(document.querySelector(".pnb-cut a"))')
case('m3-none', 'id=lrfix&' + NIL, [('said', N, None, {'noMatch': CUT + ' The row limit is on, so there may be more. The report’s owner or an editor can turn it off.' + ALL, 'shown': 0}), ('no notice', False, NONE, [])], n=200, state=LIM)
case('m3-none-typed', 'id=lrfix', [('said', N, 'LK.filter("V_ID = //NOSUCH//")', {'noMatch': rx('^' + CUT.replace('.', r'\.'))}), ('gone', False, 'LK.filter("")', {'noMatch': '', 'shown': 200})], n=200, state=LIM)
# an editor has the switch there, and the filter stays
case('m3-none-editor', 'id=lrfix&' + NIL.replace('NOSUCH', 'ID-1230'), [('offered', N, OFFB, ['Turn off the row limit and run again', '#']),
                                                                       ('pressed', N, '(async () => { var n = window.__queries.length; LK.click(".pnb-cut-off"); await LK.until(() => window.__queries.length > n, 8000); })()', {'total': 260, 'shown': 1, 'noMatch': '', 'search': 'V_ID = //ID-1230//'})],
     n=260, state=LIM, role='editor', live='return String(D.noLimit) === "true" || D.noLimit === true || String(D.noLimit) === "1" ? R : R.slice(0, 200)')
# only the link turns the limit on: the same link without it
case('m3-none-link', 'id=lrfix&rowlimit=true&' + NIL, [('said', N, None, {'noMatch': CUT + ' This link turns the row limit on. Search every row.' + ALL}), ('way', N, OFFB, rx(r'^Search every row\n[^?]*\?id=lrfix&search=V_ID'))], n=200)
# every row was there; another reason is at hand; a snapshot's rows
case('m3-none-60', 'id=lrfix&' + NIL, [('as before', False, None, {'noMatch': 'Clear the filter to see all 60 rows again, or adjust it.'})], state=LIM)
case('m3-none-all', 'id=lrfix&' + NIL, [('as before', False, None, {'noMatch': ALL})], n=200)
case('m3-none-lacks', 'id=lrfix&search=NOSUCH%20%3D%205', [('that', False, None, {'noMatch': rx('^This report has no column named NOSUCH')})], n=200, state=LIM)
case('m3-none-snap', 'id=lrfix&snap=3&' + NIL, [('as before', False, None, {'noMatch': ALL})], n=200, state=LIM, snaps={'3': {'js': 'return R', 'name': 'Two hundred', 'at': '2026-11-02 10:00:00'}})
case('m3-none-grp', 'id=lrfix&' + NIL, [('said', N, None, {'noMatch': rx('^' + CUT.replace('.', r'\.'))})], n=200, state=dict(LIM, groupBy='V_STATUS'))
case('m3-none-piv', 'id=lrfix&' + NIL, [('said', N, V('LK.until(() => /no cells/.test(LK.text("#pivot-output-container")), 8000).then(() => LK.text("#pivot-output-container"))'), rx('with the current answers and filters.' + CUT.replace('.', r'\.') + ' The row limit is on'))], n=200, state=dict(PIV, **LIM))
# some were found: the link's notice says what was searched. Not for a filter of the reader's own, nor where every row was there
SOMEQ = 'search=V_STATUS%20%3D%20//Open//'
CUTN = "Only the first 200 rows of this report were searched for this link's filter: the row limit is on, so there may be more that match."
case('m3-some', 'id=lrfix&' + SOMEQ, [('said', N, NOTE, rx('^' + re.escape(CUTN)))], n=200, state=LIM)
case('m3-some-view', 'id=lrfix&view=' + view(s='V_STATUS = //Open//'), [('said', N, NOTE, rx(re.escape(CUTN)))], n=200, state=LIM)
case('m3-some-60', 'id=lrfix&' + SOMEQ, [('quiet', False, NONE, [])], state=LIM)
case('m3-some-all', 'id=lrfix&' + SOMEQ, [('quiet', False, NONE, [])], n=200)
case('m3-some-mine', 'id=lrfix', [('quiet', False, 'LK.filter("V_STATUS = //Open//")', {'notices': []})], n=200, state=LIM)
# rowlimit=false is an editor's
NOTF = r"^This link's rowlimit=false was not used: only the editors of this report can turn its row limit off\. This page has the first 200 rows, and there may be more\."
case('m3-false', 'id=lrfix&rowlimit=false', [('said', N, NOTE, rx(NOTF)), ('rows', False, None, {'total': 200})], n=200, state=LIM)
case('m3-false-search', 'id=lrfix&rowlimit=false&' + SOMEQ, [('once', N, NOTE, rx(NOTF))], n=200, state=LIM)
case('m3-false-60', 'id=lrfix&rowlimit=false', [('quiet', False, NONE, [])], state=LIM)
case('m3-false-all', 'id=lrfix&rowlimit=false', [('quiet', False, NONE, [])], n=200)
case('m3-false-editor', 'id=lrfix&rowlimit=false', [('quiet', False, NONE, [])], n=200, state=LIM, role='editor')
# files
case('m3-dl', 'id=lrfix&download=csv&' + NIL, [('said', N, None, {'dl': rx(r"^No row matches this link's filter ?V_ID = //NOSUCH// ?" + CUT.replace('.', r'\.') + r' This report is saved with its row limit on, so there may be more\. The report.s owner or an editor can turn the limit off\. ?Open the report\.$'), 'files': []})], n=200, state=LIM)
case('m3-dl-link', 'id=lrfix&rowlimit=true&download=csv&' + NIL, [('said', N, None, {'dl': rx(CUT.replace('.', r'\.') + r' This link asks for them \(rowlimit=true\)\. Search every row\.')})], n=200)
case('m3-dl-60', 'id=lrfix&download=csv&' + NIL, [('as before', False, None, {'dl': rx(r"^No row matches this link's filter ?V_ID = //NOSUCH// ?Open the report\.$")})], state=LIM)
# a copied view says who its "row limit off" is for
case('m3-copy', 'id=lrfix&rowlimit=false', [('says', N, V('window.PenumbraViewLink.build().included'), rx(r'row limit off \(for editors only\)'))], n=200, state=LIM, role='editor')

# ---- 5. a first run without a table: the next one lays the saved layout ---------------------------------------------------------------------
SQLX = 'SELECT V_ID, V_NAME, V_AMOUNT, V_DATE, V_LINK, V_STATUS, H_TEXT, H_NUM, H_MONEY, H_DATE, H_HTML, H_JSON, H_ENT, H_NL, H_NULL, H_GROUP, H_GROUP2, H_AMT, H_FLAG, H_CODE FROM LR_FIXTURE'
TW = [{'name': 'TWICE', 'formula': '{V_AMOUNT} * 2', 'format': 'number'}]
LAY = {'query': SQLX, 'calcColumns': TW}
COLS = V("Array.from(document.querySelectorAll('#tableHeader th[data-colname]')).filter(t => t.style.display !== 'none').map(t => t.getAttribute('data-colname')).join(' ')")
SIX = '# V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS'
SIXT = SIX + ' TWICE'
def refused(status, **j): return {'status': status, 'json': j}
TOOMANY = refused(429, error_code='too_many_queries', error='You already have 3 reports running.', limit=3)
TOOSLOW = refused(504, error_code='timeout', error='This report took too long and was stopped.', timeout_seconds=120)
TOOBIG = refused(413, error_code='too_much_data', error='This report returned more data than can be loaded at once.', rows_fetched=90000)
CLOSED = refused(503, error_code='maintenance', error='Down for maintenance.')
BROKEN = refused(500, error='ORA-00942: table or view does not exist')
EXPIRED = {'status': 403}
def then(*first): return dict(answer=list(first) + [None])
def second(want, flag=N): return [('no table', False, None, {'total': 0}), ('then rows', False, 'LK.run()', {'total': 60}), ('its columns', flag, COLS, want), ('again', flag, V('LK.run().then(() => %s)' % COLS[1]), want)]
case('l3-first', 'id=lrfix', [('its columns', False, COLS, SIXT), ('again', False, V('LK.run().then(() => %s)' % COLS[1]), SIXT)], state=LAY)
case('l3-empty', 'id=lrfix', second(SIXT), state=LAY, **then({'data': []}))
case('l3-empty2', 'id=lrfix', [('no table', False, 'LK.run()', {'total': 0}), ('then rows', False, 'LK.run()', {'total': 60}), ('its columns', N, COLS, SIXT)], state=LAY, **then({'data': []}, TOOMANY))
case('l3-many', 'id=lrfix', second(SIXT), state=LAY, **then(TOOMANY))
case('l3-slow', 'id=lrfix', second(SIXT), state=LAY, **then(TOOSLOW))
case('l3-big', 'id=lrfix', second(SIXT), state=LAY, **then(TOOBIG))
case('l3-closed', 'id=lrfix', second(SIXT), state=LAY, **then(CLOSED))
case('l3-error', 'id=lrfix', second(SIXT), state=LAY, **then(BROKEN))
case('l3-signin', 'id=lrfix', second(SIXT, False), state=LAY, **then(EXPIRED))
# the button on the card itself; a tile presses it on its own
case('l3-button', 'id=lrfix', [('card', False, None, {'err': rx('Too many reports running')}), ('pressed', False, '(async () => { var n = window.__queries.length; LK.click("#errorBox [data-pnb-act=rerun]"); await LK.until(() => window.__queries.length > n, 8000); })()', {'total': 60}), ('its columns', N, COLS, SIXT)], state=LAY, **then(TOOMANY))
case('l3-tile', 'id=lrfix', [('by itself', False, '(async () => { await LK.until(() => window.__queries.length > 1, 9000); })()', {'total': 60, 'runs': 2}), ('its columns', N, COLS, SIXT)], state=LAY, body='embed-view', **then(TOOMANY))
# stopped, and overtaken by a newer run
BEGUN = 'while (!window.LK) await new Promise(r => setTimeout(r, 25)); await LK.until(() => window.__queries.length, 8000); await LK.sleep(150); '
case('l3-stop', 'id=lrfix', [('stopped', False, None, {'total': 0, 'err': rx('You stopped the run'), 'runs': 1}), ('then rows', False, 'LK.run()', {'total': 60, 'runs': 2}), ('its columns', N, COLS, SIXT)],
     state=LAY, slow=[9000, 0], early=BEGUN + 'window.jQuery("#stopQueryBtn").trigger("click");')
case('l3-newer', 'id=lrfix', [('then rows', False, None, {'total': 60, 'runs': 2}), ('its columns', N, COLS, SIXT)], state=LAY, slow=[9000, 0], early=BEGUN + 'window.jQuery("#executeQuery").trigger("click");')
# the view it was saved with
SORTD = [{'colIdentifier': 'V_AMOUNT', 'colIndex': 2, 'direction': 'desc'}]
for _n, _a in (('empty', {'data': []}), ('many', TOOMANY)):
    case('l3-sort-' + _n, 'id=lrfix', [('then rows', False, 'LK.run()', {'total': 60, 'sort': ['V_AMOUNT desc']}), ('its columns', N, COLS, SIX)], state=dict(LAY, calcColumns=[], sortCriteria=SORTD), **then(_a))
    case('l3-link-' + _n, 'id=lrfix&sort=V_NAME%7Cdesc&rows=25&search=V_STATUS%20%3D%20//Open//', [('then rows', False, 'LK.run()', {'sort': ['V_NAME desc'], 'sel': '25', 'search': 'V_STATUS = //Open//'}), ('its columns', N, COLS, SIXT)], state=dict(LAY, sortCriteria=SORTD), **then(_a))
    case('l3-grp-' + _n, 'id=lrfix', [('then rows', False, 'LK.run()', {'view': 'grouped'}), ('its columns', N, COLS, SIXT)], state=dict(LAY, groupBy='V_STATUS'), **then(_a))
    case('l3-piv-' + _n, 'id=lrfix', [('then rows', False, 'LK.run()', {'view': 'pivot'}), ('its columns', N, COLS, SIXT)], state=dict(LAY, **PIV), **then(_a))
    ORD3 = ['V_NAME', 'V_AMOUNT', 'V_STATUS'] + [c for c in SQLX[7:].split(' FROM')[0].split(', ') if c not in ('V_NAME', 'V_AMOUNT', 'V_STATUS')]
    case('l3-view-' + _n, 'id=lrfix&view=' + view(c={'o': ORD3, 'v': ['V_NAME', 'V_AMOUNT', 'V_STATUS'], 'n': 1}), [('then rows', False, 'LK.run()', {'total': 60}), ('its columns', N, COLS, rx('^# V_NAME V_AMOUNT V_STATUS'))], state=LAY, **then(_a))
    # the reader's own columns still come first
    case('l3-mine-' + _n, 'id=lrfix', [('then rows', False, 'LK.run()', {'total': 60}), ('theirs', False, COLS, rx('^V_NAME V_STATUS'))], state=dict(LAY, calcColumns=[]), ls={'penumbra_column_prefs': {'lrfix': {'order': ['V_NAME', 'V_STATUS'] + [c for c in ORD3 if c not in ('V_NAME', 'V_STATUS')], 'visible': ['V_NAME', 'V_STATUS'], 'isNumVisible': False}}}, **then(_a))
# a save after it: the list of changes is empty and the report keeps its columns and its calculated one, also when nothing ran in between
# (its calculated column has its place in the saved layout, as a save writes it)
LAYS = dict(LAY, visibleColumns=['#', 0, 1, 2, 3, 4, 5, 20], columnOrder=list(range(21)), layoutColumnNames=SQLX[7:].split(' FROM')[0].split(', ') + ['TWICE'])
KEPT = V("LK.save('lrfix').then(s => [s.visibleColumns.join(' '), (s.calcColumns || []).map(c => c.name).join(' ')])")
case('l3-save-first', 'id=lrfix', [('list', False, V('LK.openSave()'), no(rx('Columns'))), ('saved', False, KEPT, ['# 0 1 2 3 4 5 20', 'TWICE'])], state=LAYS, role='editor')
for _n, _a in (('empty', {'data': []}), ('many', TOOMANY), ('error', BROKEN)):
    case('l3-save-' + _n, 'id=lrfix', [('then rows', False, 'LK.run()', {'total': 60}), ('list', N, V('LK.openSave()'), no(rx('Columns'))), ('saved', N, KEPT, ['# 0 1 2 3 4 5 20', 'TWICE'])], state=LAYS, role='editor', **then(_a))
    case('l3-save0-' + _n, 'id=lrfix', [('list', False, V('LK.openSave()'), no(rx('Columns'))), ('saved', N if _n != 'empty' else False, KEPT, ['# 0 1 2 3 4 5 20', 'TWICE'])], state=LAYS, role='editor', **then(_a))
# an editor mends the SQL first: the saved layout by its columns' names, and every column where none of them is left
ED = lambda q: 'window.jQuery(".CodeMirror")[0].CodeMirror.setValue(%r)' % q
case('l3-mended', 'id=lrfix', [('then rows', False, '(async () => { %s; await LK.run(); })()' % ED(SQLX + ' WHERE 1 = 1'), {'total': 60}), ('its columns', N, COLS, SIXT)], state=LAYS, role='editor', **then(BROKEN))
OTHERC = "return R.map((r, i) => ({ P_ONE: i, P_TWO: 'a', P_THREE: 'b', P_FOUR: 'c', P_FIVE: 'd', P_SIX: 'e', P_SEVEN: 'f', P_EIGHT: 'g' }))"
case('l3-other', 'id=lrfix', [('then rows', False, '(async () => { %s; await LK.run(); })()' % ED('SELECT P_ONE, P_TWO, P_THREE, P_FOUR, P_FIVE, P_SIX, P_SEVEN, P_EIGHT FROM ANOTHER'), {'total': 60}), ('every column', False, COLS, '# P_ONE P_TWO P_THREE P_FOUR P_FIVE P_SIX P_SEVEN P_EIGHT')],
     state=dict(LAYS, calcColumns=[]), role='editor', answer=[BROKEN, None], live='return N < 2 ? [] : (function () { %s })()' % OTHERC)
QLAY = dict(LAYS, query=SQLX + ' WHERE C = ' + COL)
case('l3-cancel', 'id=lrfix', [('asked', False, None, {'ask': rx('Pick a college'), 'runs': 0}), ('cancelled', False, 'LK.press("cancel")', {'ask': None, 'total': 0}),
                               ('then rows', False, '(async () => { window.jQuery("#executeQuery").trigger("click"); await LK.until(() => LK.state().ask, 8000); await LK.type("14"); await LK.press("ok"); })()', {'total': 60}), ('its columns', False, COLS, SIXT)], state=QLAY)

# ---- 6. a save after a shared view: what the view brought starts unticked --------------------------------------------------------------------
NAMES = SQLX[7:].split(' FROM')[0].split(', ')
OWN = dict(LAYS, sortCriteria=SORTD, rowsPerPage='100', rowExpandDefault=True, columnWidths={'V_NAME': 200}, frozenCols=1, columnSummaries={'V_AMOUNT': 'avg'}, noLimit=False, theme='theme-default', density='standard')
THREE = {'o': ORD3, 'v': ['V_NAME', 'V_AMOUNT', 'V_STATUS'], 'n': 1}
# a view is whole: what it does not name is the plain page's, not the report's
ALLV = view(o='V_NAME|desc', r='25', rh=0, c=THREE, fz=2, w={'V_STATUS': 320}, cs={'V_AMOUNT': 'max'}, sb=False)
LIST, LISTS = V('LK.list()'), V('LK.lists()')
def wrote(i='lrfix'): return V("LK.wrote('%s')" % i)
def L(*k): return ['%s - from this link' % x for x in k]
def saves(name, v, rows, flag=N, state=OWN, **cfg):
    case('s3-' + name, 'id=lrfix&view=' + v, [('list', flag, LIST, rows), ('report as it was', flag, wrote(), [])], state=state, role='editor', **cfg)
ALLR = ('Rows per page', 'Consistent row height', 'Sort', 'Columns', 'Frozen columns', 'Footer badges', 'Column summaries', 'Column widths')
REST = ('Frozen columns', 'Column summaries', 'Column widths')
case('s3-plain', 'id=lrfix', [('list', False, LIST, []), ('report as it was', False, wrote(), [])], state=OWN, role='editor')
saves('all', ALLV, L(*ALLR))
case('s3-all-limit', 'id=lrfix&rowlimit=false&view=' + ALLV, [('list', N, LIST, L('Row limit', *ALLR)), ('report as it was', N, wrote(), [])], state=OWN, role='editor')
GR = dict(by='V_STATUS', agg={'column': 'V_AMOUNT', 'type': 'sum'}, sort={'key': 'count', 'dir': 'desc'}, depth=1, layout='stacked')
GS = dict(OWN, groupBy='H_GROUP', groupStartDepth=3, groupSort={'key': 'label', 'dir': 'asc'}, groupLayout='stacked')
PS = dict(OWN, sortCriteria=[], **PIV)
PV2 = dict(PIV['pivot'], rows=['H_FLAG'])
saves('grp', view(m='group', g=GR), L('Sort', 'Grouping', *REST))
saves('piv', view(m='pivot', p=PIV['pivot']), L('Pivot and sort', *REST))
saves('cards', view(cv=1, cz='large'), L('Sort', *REST) + L('Card setup'))
saves('order', view(cso={'V_STATUS': ['Open', 'Closed']}, csd={'V_STATUS': 'desc'}), L('Sort', *REST) + L('Custom sort orders'))
# the report opens grouped or as a pivot, the view otherwise
saves('flat-grp', view(), L('Sort', 'Grouping', *REST), state=GS)
saves('flat-piv', view(), L('Pivot', *REST), state=PS)
saves('grp-grp', view(m='group', g=GR), L('Sort', 'Grouping', *REST), state=GS)
saves('piv-grp', view(m='pivot', p=PIV['pivot']), L('Grouping, pivot and sort', *REST), state=GS)
saves('grp-piv', view(m='group', g=GR), L('Grouping and pivot', *REST), state=PS)
saves('piv-piv', view(m='pivot', p=PV2), L('Pivot', *REST), state=PS)
# changed by the editor on top of the view: still the view's, and it says so. Replaced by the editor: theirs, ticked as ever
def DO(js): return '(async () => { %s; await LK.sleep(900); await LK.settled(); })()' % js
def HID(col, on='false'): return "var A = window.Penumbra.headerMenu, l = A.layout(); l.cols.filter(c => c.colName === '%s')[0].visible = %s; A.applyLayout(l)" % (col, on)
MIX = lambda *k: ['%s - from this link, changed by you' % x for x in k]
PTH = "var t = Array.from(document.querySelectorAll('#pivot-output-container th')).filter(x => /^Open/.test(x.textContent.trim()) && !x.hasAttribute('colspan'))[0]; window.Penumbra.pivotMenu.sort(t, 'desc')"
def then3(name, v, js, rows, wr, flag=N, state=OWN, **cfg):
    case('s3-' + name, 'id=lrfix&view=' + v, [('changed', False, DO(js), {}), ('list', flag, LIST, rows), ('wrote', flag, wrote(), wr)], state=state, role='editor', **cfg)
A_ = L(*ALLR)
then3('sorted', ALLV, "await LK.sortBy('V_ID')", A_[:2] + ['Sort +'] + A_[3:], ['sortCriteria: [{"colIdentifier":"V_ID","colIndex":0,"direction":"asc"}]'])
then3('hid', ALLV, HID('V_STATUS'), A_[:3] + MIX('Columns') + A_[4:], [])
then3('shown', ALLV, HID('V_DATE', 'true'), A_[:3] + MIX('Columns') + A_[4:], [])
then3('rows', ALLV, "$('#rowsPerPageSelector').val('50').trigger('change')", ['Rows per page +'] + A_[1:], ['rowsPerPage: "50"'])
then3('summary', ALLV, "window.Penumbra.setColSummary('V_AMOUNT', 'min')", A_[:6] + ['Column summaries +'] + A_[7:], ['columnSummaries: {"V_AMOUNT":"min"}'])
then3('summary2', ALLV, "window.Penumbra.setColSummary('V_NAME', 'count')", A_[:6] + MIX('Column summaries') + A_[7:], [])
then3('frozen', ALLV, "window.Penumbra.headerMenu.setFrozen(3)", A_[:4] + ['Frozen columns +'] + A_[5:], ['frozenCols: 3'])
then3('piv-sorted', view(m='pivot', p=PIV['pivot']), PTH, MIX('Pivot and sort') + L(*REST), [])
then3('piv2-sorted', view(m='pivot', p=PV2), PTH, MIX('Pivot and sort') + L(*REST), [], state=PS)
then3('regrouped', view(m='group', g=GR), "window.Penumbra.groupByColumn('H_FLAG')", L('Sort') + ['Grouping +'] + L(*REST), ['groupAgg: {"column":"V_AMOUNT","type":"sum"}', 'groupBy: "H_FLAG"', 'groupSort: {"key":"count","dir":"desc"}', 'groupStartDepth: 1'])
then3('grp-sorted', view(m='group', g=GR), "window.Penumbra.groupMenu.sort('label', 'desc')", L('Sort') + MIX('Grouping') + L(*REST), [])
then3('ungrouped', view(m='group', g=GR), "window.Penumbra.headerMenu.ungroup()", L('Sort') + L(*REST), [])
then3('ungrouped2', view(m='group', g=GR), "window.Penumbra.headerMenu.ungroup()", L('Sort') + ['Grouping +'] + L(*REST), ['groupBy: none', 'groupLayout: none', 'groupSort: none', 'groupStartDepth: none'], state=GS)
# ticked by hand: saved, the rest not
case('s3-tick', 'id=lrfix&view=' + ALLV, [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tick("Columns").then(() => LK.list(false))'), A_[:3] + ['Columns + from this link'] + A_[4:]),
                                          ('wrote', N, wrote(), ['columnOrder: [1,2,5,0,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]', 'visibleColumns: ["#",1,2,5,20]'])], state=OWN, role='editor')
case('s3-tick-grp', 'id=lrfix&view=' + view(m='group', g=GR), [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tick("Grouping").then(() => LK.list(false))'), L('Sort') + ['Grouping + from this link'] + L(*REST)),
                                          ('wrote', N, wrote(), ['groupAgg: {"column":"V_AMOUNT","type":"sum"}', 'groupBy: "V_STATUS"', 'groupSort: {"key":"count","dir":"desc"}', 'groupStartDepth: 1'])], state=OWN, role='editor')
# the SQL corrected first: the report keeps its columns, sort and widths, also where the new SQL puts the columns in other places: what a plain visit saves
def SQLTO(q): return DO('%s; await LK.run()' % ED(q))
case('s3-sql', 'id=lrfix&view=' + ALLV, [('run', False, SQLTO(SQLX + ' WHERE 1 = 1'), {'total': 60}), ('list', N, LIST, ['SQL'] + A_), ('wrote', N, wrote(), ['query: "%s WHERE 1 = 1"' % SQLX])], state=OWN, role='editor')
NEWC = 'SELECT A_NEW, ' + SQLX[7:]
ADD = 'return N < 2 ? R : R.map(r => Object.assign({A_NEW: 7}, r))'
def jl(x): return json.dumps(x, separators=(',', ':'))
MOVED = ['columnOrder: ' + jl(list(range(1, 22)) + [0]), ('layoutColumnNames: ' + jl(['A_NEW'] + NAMES + ['TWICE'])), 'query: ' + jl(NEWC), 'sortCriteria: [{"colIdentifier":"V_AMOUNT","colIndex":3,"direction":"desc"}]', 'visibleColumns: ["#",1,2,3,4,5,6,21,0]']
OLD = {k: v for k, v in OWN.items() if k != 'layoutColumnNames'}
case('s3-sql-plain', 'id=lrfix', [('run', False, SQLTO(NEWC), {'total': 60}), ('list', False, LIST, ['SQL', 'Columns +']), ('wrote', False, wrote(), MOVED)], state=OWN, role='editor', live=ADD)
case('s3-sql-col', 'id=lrfix&view=' + ALLV, [('run', False, SQLTO(NEWC), {'total': 60}), ('seen', False, COLS, '# V_NAME V_AMOUNT V_STATUS TWICE A_NEW'), ('list', N, LIST, ['SQL'] + A_), ('wrote', N, wrote(), MOVED)], state=OWN, role='editor', live=ADD)
case('s3-sql-old', 'id=lrfix&view=' + ALLV, [('run', False, SQLTO(NEWC), {'total': 60}), ('list', N, LIST, ['SQL'] + A_), ('wrote', N, wrote(), MOVED)], state=OLD, role='editor', live=ADD)
# calculated columns: the view leaves the report's out and brings one of its own
HALF = {'name': 'HALF', 'formula': '{V_AMOUNT} / 2', 'format': 'number'}
CV = view(c=THREE, cc=[HALF], cdr=['TWICE'])
C_ = L('Sort', 'Columns', *REST)
case('s3-calc', 'id=lrfix&view=' + CV, [('seen', False, COLS, '# V_NAME V_AMOUNT V_STATUS HALF'), ('list', N, LIST, C_), ('lists', N, LISTS, ['HALF -', 'remove TWICE -']), ('report as it was', N, wrote(), [])], state=OWN, role='editor')
case('s3-calc-tick', 'id=lrfix&view=' + CV, [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tickIn("HALF")'), ['HALF +', 'remove TWICE -']),
                                             ('wrote', N, wrote(), ['calcColumns: ' + jl(TW + [HALF]), 'columnOrder: ' + jl(list(range(22))), 'layoutColumnNames: ' + jl(NAMES + ['TWICE', 'HALF']), 'visibleColumns: ["#",0,1,2,3,4,5,20,21]'])], state=OWN, role='editor')
case('s3-calc-drop', 'id=lrfix&view=' + CV, [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tickIn("TWICE")'), ['HALF -', 'remove TWICE +']),
                                             ('wrote', N, wrote(), ['calcColumns: none', 'columnOrder: ' + jl(list(range(20))), 'layoutColumnNames: ' + jl(NAMES), 'visibleColumns: ["#",0,1,2,3,4,5]'])], state=OWN, role='editor')
# a copy is of what is on screen: the view, with its calculated columns, formats and rules. A box ticked or unticked by hand stands either way
HL = {'V_AMOUNT': [{'id': 'a1', 'w': '> 50', 'css': 'background-color: #ccffcc', 'row': False}]}
FULL = view(o='V_NAME|desc', c=THREE, cc=[HALF], cdr=['TWICE'], fm={'V_AMOUNT': 'number:1'}, hl=HL)
TOCOPY = "(async () => { await LK.openSave(); window.jQuery('#serverSaveIdInput').val('lrcopy').trigger('input'); await LK.sleep(1500); return LK.lists(); })()"
BACK = "(async () => { window.jQuery('#serverSaveIdInput').val('lrfix').trigger('input'); await LK.sleep(1500); return LK.lists(); })()"
OFF4, ON4 = ['HALF -', 'remove TWICE -', 'V_AMOUNT: format Number, 1 decimal -', 'V_AMOUNT: > 50 -'], ['HALF +', 'remove TWICE +', 'V_AMOUNT: format Number, 1 decimal +', 'V_AMOUNT: > 50 +']
VIEWED = ['calcColumns: ' + jl([HALF]), 'columnFormats: {"V_AMOUNT":"number:1"}', 'columnHighlights: ' + jl(HL), 'columnOrder: [1,2,5,0,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]', 'columnSummaries: none', 'columnWidths: none', 'frozenCols: none',
          'layoutColumnNames: ' + jl(NAMES + ['HALF']), 'sortCriteria: [{"colIdentifier":"V_NAME","colIndex":1,"direction":"desc"}]', 'visibleColumns: ["#",1,2,5,20]']
case('s3-lists', 'id=lrfix&view=' + FULL, [('list', N, LIST, C_), ('lists', N, LISTS, OFF4), ('says', False, V("LK.text('#pnbHlSaveRow small')"), rx('^This page opened from a shared view: these came with the link .or were changed here., so none is ticked')), ('report as it was', N, wrote(), [])], state=OWN, role='editor')
case('s3-copy', 'id=lrfix&view=' + FULL, [('lists', N, V(TOCOPY), ON4), ('says', N, V("LK.text('#pnbSaveChg')"), every(rx(r'lrcopy is saved as it is on screen, and lrfix stays as it is\..*Ticked ones are saved with the copy'), no(rx('Left out')))), ('wrote', N, wrote('lrcopy'), VIEWED)], state=OWN, role='editor')
case('s3-copy-hand', 'id=lrfix&view=' + FULL, [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tickIn("HALF")'), ['HALF +'] + OFF4[1:]), ('a copy', N, V(TOCOPY.replace('await LK.openSave(); ', '')), ON4),
                                               ('unticked', N, V('LK.tickIn("> 50")'), ON4[:3] + OFF4[3:]), ('back', N, V(BACK), ['HALF +'] + OFF4[1:]), ('again', N, V(TOCOPY.replace('await LK.openSave(); ', '')), ON4[:3] + OFF4[3:])], state=OWN, role='editor')
case('s3-copy-plain', 'id=lrfix', [('list', False, V(TOCOPY), ['TWICE +']), ('wrote', False, wrote('lrcopy'), [])], state=OWN, role='editor')
# saved before any row came, and after a first run without rows. The row height is the view's there too: a save before the first table reads
# what the report and the view lay (rs_save_rh), where it read the app's own and wrote it for everyone
for _n, _a in (('empty', {'data': []}), ('many', TOOMANY)):
    case('s3-first-' + _n, 'id=lrfix&view=' + ALLV, [('list', N, LIST, A_), ('report as it was', N, wrote(), [])], state=OWN, role='editor', **then(_a))
    case('s3-then-' + _n, 'id=lrfix&view=' + ALLV, [('run', False, 'LK.run()', {'total': 60}), ('list', N, LIST, A_), ('report as it was', N, wrote(), [])], state=OWN, role='editor', **then(_a))
# a second save of the visit, and the page after the first one: the view is still on screen
SEEN = V("[%s, Math.round(Array.from(document.querySelectorAll('#tableHeader th')).filter(t => t.getAttribute('data-colname') === 'V_STATUS')[0].getBoundingClientRect().width), window.Penumbra.headerMenu.frozen(), LK.state().sort, LK.state().sel, LK.text('#resultsTable tfoot').slice(0, 20)]" % COLS[1])
LAID = ['# V_NAME V_AMOUNT V_STATUS TWICE', 320, 2, ['V_NAME desc'], '25', 'SUMMARY$87,394.474,9']
case('s3-twice', 'id=lrfix&view=' + ALLV, [('seen', False, SEEN, LAID), ('list', False, 'LK.openSave()', {}), ('first', N, wrote(), []), ('seen after', False, SEEN, LAID), ('run', False, 'LK.run()', {'total': 60}), ('seen again', False, SEEN, LAID), ('list again', N, LIST, A_), ('second', N, wrote(), [])], state=OWN, role='editor')
# a view that is the report as saved: nothing to leave out, and an editor's own change is theirs
SAMEV = view(o='V_AMOUNT|desc', r='100', rh=1, fz=1, w={'V_NAME': 200}, cs={'V_AMOUNT': 'avg'})
saves('same', SAMEV, [], flag=False)
then3('same-hid', SAMEV, HID('V_STATUS'), ['Columns +'], ['visibleColumns: ["#",0,1,2,3,4,20]'], flag=False)
# the theme and the density a save takes are the report's or the editor's own, never the link's
case('s3-theme', 'id=lrfix&view=' + view(th='theme-dark-blue', dn='compact'), [('shown', False, None, {'theme': 'theme-dark-blue'}), ('list', N, LIST, L('Sort', *REST)), ('report as it was', N, wrote(), [])], state=OWN, role='editor')

# ---- 14. an earlier version's page (asof=): what is changed there stays there ----------------------------------------------------------------
LIVEST = dict(OWN, visibleColumns=['#', 0, 1, 2, 3, 4, 5, 6, 7, 20])
OLDST = {'visibleColumns': ['#', 0, 1, 2, 3], 'columnOrder': [3, 2, 1, 0] + list(range(4, 20)), 'calcColumns': [], 'layoutColumnNames': NAMES, 'columnWidths': {}, 'frozenCols': 0, 'columnSummaries': {}}
LIVEC = '# V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS H_TEXT H_NUM TWICE'
ASOF = 'id=lrfix&asof=11538'
KEPTNOW = V("Object.keys(localStorage).filter(k => /column_prefs|calc/.test(k) && localStorage.getItem(k) !== '{}').map(k => k + ' ' + localStorage.getItem(k)).join(' / ')")
LIVEP = ('the live report', False, ('open', None, 'id=lrfix'), {})
case('a3-hide', ASOF, [('its columns', False, COLS, '# V_DATE V_AMOUNT V_NAME V_ID'), ('hidden', False, DO(HID('V_NAME')), {}), ('on this page', False, COLS, '# V_DATE V_AMOUNT V_ID'), ('kept nowhere', N, KEPTNOW, ''),
                       ('also after a run', False, V('LK.run().then(() => %s)' % COLS[1]), '# V_DATE V_AMOUNT V_ID'), LIVEP, ('as it was', N, COLS, LIVEC), ('and its save', N, LIST, []), ('wrote', N, wrote(), [])], role='editor', state=LIVEST, old=OLDST)
# their own settings show there as ever, their own columns do not, and neither is written
MINE14 = {'penumbra_column_prefs': {'lrfix': {'order': ['V_STATUS'] + [c for c in NAMES if c != 'V_STATUS'], 'visible': ['V_STATUS', 'V_ID'], 'isNumVisible': False, 'widths': {'V_AMOUNT': 333}, 'colopt': {'V_AMOUNT': {'format': 'number:1'}}}, 'other': {'frozen': 2}}}
WID = V("Math.round(Array.from(document.querySelectorAll('#tableHeader th')).filter(t => t.getAttribute('data-colname') === 'V_AMOUNT')[0].getBoundingClientRect().width)")
case('a3-mine', ASOF, [('its columns', False, COLS, '# V_DATE V_AMOUNT V_NAME V_ID'), ('my width', False, WID, 333), ('hidden', False, DO(HID('V_NAME')), {}), ('also after a run', False, V('LK.run().then(() => %s)' % COLS[1]), '# V_DATE V_AMOUNT V_ID'),
                       ('kept as it was', N, V("JSON.parse(localStorage.getItem('penumbra_column_prefs'))"), MINE14['penumbra_column_prefs']), LIVEP, ('mine', N, COLS, 'V_STATUS V_ID TWICE')], role='editor', state=LIVEST, old=OLDST, ls=MINE14)
case('a3-more', ASOF, [('changed', False, DO("window.Penumbra.headerMenu.setFrozen(2); window.Penumbra.setColSummary('V_AMOUNT', 'min')"), {}), ('kept nowhere', N, KEPTNOW, ''), LIVEP, ('as it was', N, V("window.Penumbra.headerMenu.frozen()"), 1)], role='editor', state=LIVEST, old=OLDST)
# a calculated column made there
ADDC = ("window.PenumbraCalc.openDialog(null); await LK.sleep(400); var o = document.getElementById('pnbCalcOverlay'), $n = window.jQuery('#pnbCalcName'), $f = window.jQuery('#pnbCalcFormula'); $n.val('Plus one').trigger('input'); $f.val('{V_AMOUNT} + 1').trigger('input'); await LK.sleep(500); "
        "Array.from(o.querySelectorAll('button')).filter(b => /^(Add|Save|Apply)/.test(b.textContent.trim()))[0].click(); await LK.sleep(1500)")
case('a3-calc', ASOF, [('added', False, DO(ADDC), {}), ('seen', False, COLS, '# V_DATE V_AMOUNT V_NAME V_ID PLUS_ONE'), ('kept nowhere', N, KEPTNOW, ''), ('also after a run', False, V('LK.run().then(() => %s)' % COLS[1]), '# V_DATE V_AMOUNT V_NAME V_ID PLUS_ONE'), LIVEP, ('as it was', N, COLS, LIVEC)], role='editor', state=LIVEST, old=OLDST)
case('a3-calc-live', 'id=lrfix', [('added', False, DO(ADDC), {}), ('seen', False, COLS, LIVEC + ' PLUS_ONE'), ('kept', False, KEPTNOW, rx('PLUS_ONE')), LIVEP, ('still there', False, COLS, LIVEC + ' PLUS_ONE')], role='editor', state=LIVEST)
# the panel's own button says what it did, a format's window where it is kept
PANEL = "(async () => { Penumbra.openSettingsPanel(); await LK.sleep(800); document.querySelectorAll('#spColumnList .sp-col-check')[3].click(); await LK.sleep(200); document.getElementById('spApply').click(); await LK.sleep(900); return LK.state().notices.join(' / '); })()"
ONLY = rx('APPLIED: Column layout changed for this visit only. Your own layout for the report is unchanged')
case('a3-says', ASOF, [('says', N, V(PANEL), ONLY), ('kept nowhere', N, KEPTNOW, '')], role='editor', state=LIVEST, old=OLDST)
case('a3-says-view', 'id=lrfix&view=' + ALLV, [('says', N, V(PANEL), ONLY)], role='editor', state=LIVEST)
case('a3-says-live', 'id=lrfix', [('says', False, V(PANEL), rx('SAVED: Column layout saved as a local preference'))], role='editor', state=LIVEST)
FMT = "(async () => { var th = Array.from(document.querySelectorAll('#tableHeader th')).filter(t => t.getAttribute('data-colname') === 'V_AMOUNT')[0]; window.Penumbra.headerMenu.openColFormat(th, 'V_AMOUNT', 'Amount'); await LK.sleep(500); return Array.from(document.querySelectorAll('.sp-sumtype-menu')).map(m => m.textContent).join(' '); })()"
case('a3-format', ASOF, [('says', N, V(FMT), rx('For this page only .an earlier version of the report.. Applies at once'))], role='editor', state=LIVEST, old=OLDST)
case('a3-format-live', 'id=lrfix', [('says', False, V(FMT), rx('Yours, in this browser. Applies at once'))], role='editor', state=LIVEST)
# a restore from that page still takes their own columns off the report
case('a3-restore', ASOF, [('mine', False, V('window._pnbHasMyColumns()'), True), ('dropped', False, V('window._pnbDropMyColumns()'), True), ('kept', False, V("Object.keys(JSON.parse(localStorage.getItem('penumbra_column_prefs')).lrfix)"), ['widths', 'colopt']), ('none left', False, V('window._pnbHasMyColumns()'), False)], role='editor', state=LIVEST, old=OLDST, ls=MINE14)

# ---- 9. a link's rows per page where the report hides its paging controls ---------------------------------------------------------------------
HP = {'viewOptions': {'hidePagination': True}}
PGR = V("(p => [p.style.visibility === 'hidden' ? 'hidden' : 'there', LK.state().sel, LK.state().shown])(document.getElementById('paginationControls'))")
case('r3-none', 'id=lrfix', [('every row', False, PGR, ['hidden', 'all', 60])], state=HP)
case('r3-rows', 'id=lrfix&rows=25', [('counts', N, PGR, ['there', '25', 25]), ('again', N, V('LK.run().then(() => %s)' % PGR[1]), ['there', '25', 25]), ('quiet', False, NONE, [])], state=HP)
case('r3-rows-pick', 'id=lrfix&rows=25', [('picked', N, DO("$('#rowsPerPageSelector').val('50').trigger('change')"), {'shown': 50}), ('after a run', N, V('LK.run().then(() => %s)' % PGR[1]), ['there', '50', 50]), ('a plain visit', False, ('open', None, 'id=lrfix'), {'shown': 60}), ('closed', False, PGR, ['hidden', 'all', 60])], state=HP)
case('r3-rows-all', 'id=lrfix&rows=all', [('every row', False, PGR, ['hidden', 'all', 60])], state=HP)
case('r3-rows-no', 'id=lrfix&rows=none', [('table hidden', N, V('document.body.classList.contains("pnb-data-hidden")'), True), ('controls', N, V(PGR[1] + '.slice(0, 2)'), ['there', 'none'])], state=HP, quiet=True)
case('r3-rows-bad', 'id=lrfix&rows=75', [('every row', False, PGR, ['hidden', 'all', 60]), ('why', False, NOTE, rx("^This link's rows=75 was not used: use 10, 25"))], state=HP)
case('r3-view', 'id=lrfix&view=' + view(r='25'), [('counts', N, PGR, ['there', '25', 25])], state=HP)
case('r3-view-none', 'id=lrfix&view=' + view(s='V_STATUS = //Open//'), [('every row', False, PGR, ['hidden', 'all', 21])], state=HP)
case('r3-snap', 'id=lrfix&snap=7&rows=10', [('counts', N, PGR, ['there', '10', 10])], state=HP, snapOf='lrfix')
case('r3-mine', 'id=lrfix', [('not used', False, PGR, ['hidden', 'all', 60])], state=HP, ls={'penumbra_report_preferences': {'lrfix': '10'}})
case('r3-mine-link', 'id=lrfix&rows=25', [('the link', N, PGR, ['there', '25', 25])], state=HP, ls={'penumbra_report_preferences': {'lrfix': '10'}})
case('r3-editor', 'id=lrfix&rows=25', [('as before', False, PGR, ['there', '25', 25])], state=HP, role='editor')

# ---- 20. what a link sets for the visit, against the reader's own --------------------------------------------------------------------------------
# Keep as my view: the shading, which a shared view carries in its address
SHD = V("document.querySelectorAll('#resultsTable tbody td').length ? Array.from(document.querySelectorAll('#tableHeader th')).filter(t => Array.from(document.querySelectorAll('#resultsTable tbody td[data-column=\"' + t.getAttribute('data-column') + '\"]')).some(td => /gradient|background/.test(td.getAttribute('style') || ''))).map(t => t.getAttribute('data-colname')) : null")
SHK = V("(JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}').lrfix || {}).shade || null")
KEEPV = "(async () => { window.__pnbVlNav = u => { window.__left = u; }; window.PenumbraViewLink.keep(); await LK.sleep(600); })()"
VSH = 'id=lrfix&shade=V_AMOUNT%7Cbar&view=' + view(s='V_STATUS = //Open//')
PLAINP = ('the report', False, ('open', None, 'id=lrfix'), {})
case('o3-keep', VSH, [('shaded', False, SHD, ['V_AMOUNT']), ('kept', False, KEEPV, {}), ('stored', N, SHK, {'V_AMOUNT': 'bar'}), PLAINP, ('shaded too', N, SHD, ['V_AMOUNT'])])
# what is on screen is kept: the view's and one picked there, not the reader's own from before
case('o3-keep-mine', VSH, [('shaded', False, SHD, ['V_AMOUNT']), ('picked', False, DO("window.Penumbra.setShade('V_ID', 'scale')"), {}), ('kept', False, KEEPV, {}), ('stored', N, SHK, {'V_AMOUNT': 'bar', 'V_ID': 'scale'})], ls={'penumbra_column_prefs': {'lrfix': {'shade': {'H_NUM': 'bar'}}}})
case('o3-keep-off', VSH, [('taken off', False, DO("window.Penumbra.setShade('V_AMOUNT', '')"), {}), ('kept', False, KEEPV, {}), ('none', False, SHK, None)])
case('o3-keep-closed', VSH, [('not used', False, SHD, []), ('kept', False, KEEPV, {}), ('theirs stays', False, SHK, {'H_NUM': 'bar'})], state={'viewOptions': {'hideColOptions': True}}, ls={'penumbra_column_prefs': {'lrfix': {'shade': {'H_NUM': 'bar'}}}})

# Settings names the look on screen
LOOKS = V("(async () => { if (!document.querySelector('#settingsPanel').classList.contains('is-open')) Penumbra.openSettingsPanel(); await LK.sleep(500); const g = (id, h) => { const s = document.querySelector(id), o = s.options[s.selectedIndex]; return (o ? o.textContent.trim() : '?') + ' / ' + document.querySelector(h).textContent.trim(); }; return [g('#spThemeSelector', '#spThemeDefaultHint'), g('#spDensitySelector', '#spDensityDefaultHint'), document.body.getAttribute('data-theme') + ' ' + (document.body.className.match(/density-[a-z-]+/) || ['density-standard'])[0]]; })()")
def PICK(sel, v): return "(async () => { window.jQuery('%s').val('%s').trigger('change'); await LK.sleep(900); })()" % (sel, v)
TH, DE, ALLT, ALLD = '#spThemeSelector', '#spDensitySelector', 'Use this theme on all reports I view', 'Use this density on all reports I view'
case('o3-look-none', 'id=lrfix', [('the report', False, LOOKS, ["Default Light (this report's default) / ", "Standard (this report's default) / ", 'theme-default density-standard'])])
case('o3-look', 'id=lrfix&theme=ember&density=compact', [('on screen', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, 'Compact / From this link \u00b7 ' + ALLD, 'theme-ember density-compact']),
     ('the one before', False, PICK(TH, 'report-default'), {}), ('theme', N, LOOKS, ["Default Light (this report's default) / ", 'Compact / From this link \u00b7 ' + ALLD, 'theme-default density-compact']),
     ('another', False, PICK(DE, 'easy-read'), {}), ('density', False, LOOKS, ["Default Light (this report's default) / ", 'Easy Read / ' + ALLD, 'theme-default density-easy-read']),
     ('also after a run', False, V('LK.run().then(() => %s)' % LOOKS[1]), ["Default Light (this report's default) / ", 'Easy Read / ' + ALLD, 'theme-default density-easy-read'])])
case('o3-look-own', 'id=lrfix&theme=ember&density=compact', [('on screen', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, 'Compact / From this link \u00b7 ' + ALLD, 'theme-ember density-compact'])],
     ls={'penumbra_pref_theme': {'lrfix': 'theme-dark-blue'}, 'penumbra_user_density': 'easy-read'})
case('o3-look-same', 'id=lrfix&theme=ember', [('mine', False, LOOKS, ['Ember / ' + ALLT, "Standard (this report's default) / ", 'theme-ember density-standard'])], ls={'penumbra_pref_theme': {'lrfix': 'theme-ember'}})
case('o3-look-random', 'id=lrfix&theme=ember', [('on screen', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, "Standard (this report's default) / ", 'theme-ember density-standard'])], ls={'penumbra_pref_theme': {'lrfix': 'random'}})
case('o3-look-report', 'id=lrfix&theme=ember', [('the report\'s', N, LOOKS, ["Ember (this report's default) / From this link", "Standard (this report's default) / ", 'theme-ember density-standard'])], state={'theme': 'theme-ember'}, ls={'penumbra_pref_theme': {'lrfix': 'theme-dark-blue'}})
case('o3-look-all', 'id=lrfix&theme=ember', [('for all reports', N, "(async () => { Penumbra.openSettingsPanel(); await LK.sleep(500); document.querySelector('#spThemeMakeGlobal').click(); await LK.sleep(500); })()", {}),
     ('said', N, LOOKS, ['Ember (my global default) / (this is your default on all reports \u00b7 clear)', "Standard (this report's default) / ", 'theme-ember density-standard'])])
VLK = 'id=lrfix&view=' + view(th='theme-ember', dn='compact', s='V_STATUS = //Open//')
case('o3-look-view', VLK, [('on screen', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, 'Compact / From this link \u00b7 ' + ALLD, 'theme-ember density-compact']),
     ('picked', False, PICK(TH, 'random'), {}), ('kept', False, KEEPV, {}), ('as picked', N, V("[localStorage.getItem('penumbra_pref_theme'), localStorage.getItem('penumbra_pref_density')]"), ['{"lrfix":"random"}', '{"lrfix":"compact"}'])])
UNDO = "(async () => { document.querySelector('#action_overlay .pnb-look-undo').click(); await LK.sleep(900); })()"
case('o3-look-undo', 'id=lrfix&theme=ember&density=compact', [('picked', False, PICK(TH, 'theme-dark-blue'), {}), ('undone', False, UNDO, {}), ('the link\'s', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, 'Compact / From this link \u00b7 ' + ALLD, 'theme-ember density-compact']),
     ('nothing kept', False, V("localStorage.getItem('penumbra_pref_theme')"), '{}'), ('density too', False, PICK(DE, 'standard'), {}), ('undone', False, "(async () => { const b = document.querySelectorAll('#action_overlay .pnb-look-undo'); b[b.length - 1].click(); await LK.sleep(900); })()", {}),
     ('both', N, LOOKS, ['Ember / From this link \u00b7 ' + ALLT, 'Compact / From this link \u00b7 ' + ALLD, 'theme-ember density-compact'])])

# a link's shading is not a change of the reader's own
MYV = V("(async () => { const seen = []; for (let i = 0; i < 24; i++) { await LK.sleep(250); document.querySelectorAll('.pnb-toast-card').forEach(x => { const t = x.textContent.replace(/\\s+/g, ' ').trim(); if (seen.indexOf(t) < 0) seen.push(t); }); } const c = document.querySelector('#sbCustomCols'); return [c && c.getClientRects().length ? (/[0-9]+/.exec(c.getAttribute('aria-label') || '') || ['?'])[0] : 'none', seen.filter(t => /as you left it/.test(t)).map(t => (/\\d+ changes?/.exec(t) || [''])[0])]; })()")
case('o3-chip', 'id=lrfix&shade=V_AMOUNT%7Cbar', [('none', N, MYV, ['none', []])])
case('o3-chip-own', 'id=lrfix&shade=V_AMOUNT%7Cbar', [('one', False, MYV, ['1', ['1 change']])], ls={'penumbra_column_prefs': {'lrfix': {'shade': {'V_ID': 'bar'}}}})
case('o3-chip-pick', 'id=lrfix&shade=V_AMOUNT%7Cbar', [('picked', False, DO("window.Penumbra.setShade('V_AMOUNT', 'scale')"), {}), ('theirs', False, V('%s.then(r => r[0])' % MYV[1]), '1')])
SETS = V("window.Penumbra.headerMenu.colOptsSet ? window.Penumbra.headerMenu.colOptsSet('V_AMOUNT').filter(x => x.key === 'shade') : 'no such call'")
case('o3-menu', 'id=lrfix&shade=V_AMOUNT%7Cbar', [('says', N, SETS, [{'key': 'shade', 'label': 'Shading (from the link)', 'own': False}]), ('picked', False, DO("window.Penumbra.setShade('V_AMOUNT', 'scale')"), {}), ('theirs', False, SETS, [{'key': 'shade', 'label': 'Shading', 'own': True}])])

# a row height switched on the page stands, also after a Run
HGT = V("[document.body.classList.contains('disable-auto-expand') ? 'grow' : 'one height', localStorage.getItem('penumbra_pref_rowExpand')]")
KEYH = "(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); await LK.sleep(500); })()"
def AFTER(want, new=N): return ('after a run', new, V('LK.run().then(() => %s)' % HGT[1]), want)
case('o3-height', 'id=lrfix&rowheight=false', [('the link\'s', False, HGT, ['grow', None]), ('each run', False, V('LK.run().then(() => %s)' % HGT[1]), ['grow', None]), ('key', False, KEYH, {}), ('switched', False, HGT, ['one height', '{"lrfix":true}']), AFTER(['one height', '{"lrfix":true}']),
     ('the link again', False, ('open', None, 'id=lrfix&rowheight=false'), {}), ('opens as it says', False, HGT, ['grow', '{"lrfix":true}'])])
case('o3-height-panel', 'id=lrfix&rowheight=false', [('switched', False, "(async () => { Penumbra.openSettingsPanel(); await LK.sleep(500); document.querySelector('#spRowExpandToggle').click(); await LK.sleep(500); })()", {}), ('one height', False, HGT, ['one height', '{"lrfix":true}']), AFTER(['one height', '{"lrfix":true}'])])
case('o3-height-view', 'id=lrfix&view=' + view(rh=0, s='V_STATUS = //Open//'), [('the view\'s', False, HGT, ['grow', None]), ('key', False, KEYH, {}), AFTER(['one height', None]), ('key again', False, KEYH, {}), AFTER(['grow', None], False)])
case('o3-height-view-none', 'id=lrfix&view=' + view(s='V_STATUS = //Open//'), [('mine', False, HGT, ['grow', '{"lrfix":false}']), ('key', False, KEYH, {}), AFTER(['one height', '{"lrfix":false}'])], ls={'penumbra_pref_rowExpand': {'lrfix': False}})
# ...and an editor's Save list has it as before: the link's starts unticked, a switch back to the report's is no change
case('o3-height-save', 'id=lrfix&rowheight=false', [('the link\'s', False, LIST, ['Consistent row height - from this link']), ('key', False, KEYH, {}), ('the report\'s again', False, LIST, [])], role='editor', state={'rowExpandDefault': True})

# ---- 10. a report opened from a dashboard's tile: the dashboard's filter ---------------------------------------------------------------------------
from urllib.parse import quote
def ds(*f): return quote(json.dumps({'p': '', 'f': [list(x) for x in f]}, separators=(',', ':')), safe='')
VIA = '&via=dashboard%20x'
OPENF = ['V_STATUS', 'V_STATUS = //Open//']
def DSH(**x): return dict({'shown': 21, 'search': 'V_STATUS = //Open//'}, **x)
case('b3-open', 'id=lrfix&dsearch=' + ds(OPENF) + VIA, [('filtered', False, None, DSH()), ('again', False, 'LK.run()', DSH()), ('cleared', False, "LK.filter('')", {'shown': 60, 'search': ''}), ('also after a run', N, 'LK.run()', {'shown': 60, 'search': ''}),
     ('their own', False, "LK.filter('V_STATUS = //Closed//')", {'search': 'V_STATUS = //Closed//', 'shown': 22}), ('a run ends it, as on any page', N, 'LK.run()', {'search': '', 'shown': 60}), ('quiet', False, NONE, [])])
case('b3-group', 'id=lrfix&dsearch=' + ds(OPENF) + VIA, [('filtered', False, V('LK.state().search'), 'V_STATUS = //Open//'), ('cleared', False, "LK.filter('')", {'search': ''}), ('also after a run', N, 'LK.run()', {'search': ''})], state={'groupBy': 'V_STATUS'})
case('b3-pivot', 'id=lrfix&dsearch=' + ds(OPENF) + VIA, [('filtered', False, V('LK.state().search'), 'V_STATUS = //Open//'), ('cleared', False, "LK.filter('')", {'search': ''}), ('also after a run', N, 'LK.run()', {'search': ''})], state=PIV)
case('b3-snap', 'id=lrfix&snap=7&dsearch=' + ds(OPENF) + VIA, [('filtered', False, V('LK.state().search'), 'V_STATUS = //Open//'), ('cleared', False, "LK.filter('')", {'search': ''}), ('the live rows', N, 'LK.run()', {'search': '', 'shown': 60})], snapOf='lrfix')
# a condition it has no column for
case('b3-skip', 'id=lrfix&dsearch=' + ds(['COLLEGE', 'COLLEGE = Engineering'], OPENF) + VIA, [('filtered', False, None, DSH()), ('says', N, NOTE, rx("^The dashboard's filter skipped column not in this report: COLLEGE[.]"))])
case('b3-skip-two', 'id=lrfix&dsearch=' + ds(['STATUS', 'STATUS = Open'], ['FY', 'FY = 2026']) + VIA, [('every row', False, None, {'shown': 60}), ('says', N, NOTE, rx(r"^The dashboard's filter skipped columns not in this report: STATUS \(did you mean V_STATUS\?\), FY\."))])
case('b3-bad', 'id=lrfix&dsearch=hello' + VIA, [('every row', False, None, {'shown': 60}), ('says', N, NOTE, rx("^This link's dsearch=hello was not used: it is not a dashboard's filter. A filter goes in search[.]"))])

# ---- the address follows the page -------------------------------------------------------------------------------------------------------------------
ADDR = V('LK.sleep(900).then(() => decodeURIComponent(location.search) + location.hash)')
SRCH = 'search=V_STATUS%20%3D%20//Open//'
case('u3-search', 'id=lrfix&' + SRCH + '&rows=25&sort=V_NAME%7Cdesc', [('as the link has it', False, ADDR, '?id=lrfix&search=V_STATUS = //Open//&rows=25&sort=V_NAME|desc'), ('a run', False, V('LK.run().then(() => %s)' % ADDR[1]), '?id=lrfix&search=V_STATUS = //Open//&rows=25&sort=V_NAME|desc'),
     ('cleared', False, "LK.filter('')", {}), ('gone', N, ADDR, '?id=lrfix&rows=25&sort=V_NAME|desc'), ('sorted', False, "LK.sortBy('V_AMOUNT')", {}), ('both', N, ADDR, '?id=lrfix&rows=25')])
case('u3-other', 'id=lrfix&' + SRCH, [('another', False, "LK.filter('V_ID < 10')", {}), ('gone', N, ADDR, '?id=lrfix'), ('f5', False, ('open', None, 'id=lrfix'), {'shown': 60})])
case('u3-sort', 'id=lrfix&sort=V_NAME%7Cdesc&' + SRCH, [('sorted', False, "LK.sortBy('V_AMOUNT')", {}), ('only the sort', N, ADDR, '?id=lrfix&search=V_STATUS = //Open//')])
case('u3-dash', 'id=lrfix&dsearch=' + ds(OPENF) + VIA, [('cleared', False, "LK.filter('')", {}), ('gone', N, ADDR, '?id=lrfix&via=dashboard x')])
case('u3-raw', 'id=lrfix&College=12&' + SRCH + '&theme=ember#notes', [('cleared', False, "LK.filter('')", {}), ('the rest as it was', N, V("LK.sleep(900).then(() => location.search + location.hash)"), '?id=lrfix&College=12&theme=ember#notes')], state=sql(COL), quiet=True)
case('u3-group', 'id=lrfix&sort=V_NAME%7Cdesc', [('grouped', False, DO("window.Penumbra.groupByColumn('V_STATUS')"), {}), ('stays', False, ADDR, '?id=lrfix&sort=V_NAME|desc')])
case('u3-norows', 'id=lrfix&sort=V_NAME%7Cdesc&' + SRCH, [('as the link has it', False, ADDR, '?id=lrfix&sort=V_NAME|desc&search=V_STATUS = //Open//'), ('no rows', False, V('LK.run().then(() => %s)' % ADDR[1]), '?id=lrfix&sort=V_NAME|desc&search=V_STATUS = //Open//')], answer=[None, {'data': []}])
case('u3-fails', 'id=lrfix&sort=V_NAME%7Cdesc&' + SRCH, [('as the link has it', False, ADDR, '?id=lrfix&sort=V_NAME|desc&search=V_STATUS = //Open//'), ('an error', False, V('LK.run().then(() => %s)' % ADDR[1]), '?id=lrfix&sort=V_NAME|desc&search=V_STATUS = //Open//')], answer=[None, {'error': 'ORA-00942: table or view does not exist'}])
case('u3-view', 'id=lrfix&view=' + view(s='V_STATUS = //Open//', o='V_NAME|desc'), [('cleared', False, "LK.filter('')", {}), ('a view stays', False, V("LK.sleep(900).then(() => /^[?]id=lrfix&view=/.test(location.search))"), True)])
case('u3-frame', 'id=lrfix&noadm&embed=1&' + SRCH, [('cleared', False, "LK.filter('')", {}), ('quiet', False, V('LK.errors()'), [])], body='embed-view')
# ---- 11. the links that the page's buttons make: the snapshot on screen, a blank answer, a hidden question's -------------------------------------------------
from cases_two import PRESS, S7
SLD = {'reportSnippet': "slide('<h1>One</h1>')\nslide('<h1>Two</h1>')"}
SENT = V('JSON.stringify(LK.sent())')
FL = lambda fmt='csv': V("LK.fileLink('%s')" % fmt)
CF, CS, CC, CE, SH = V('LK.copyFile()'), V('LK.copyShow()'), V('LK.copyCmp()'), V('LK.copyCmp(1)'), V('LK.copyShare()')
FILE = V('LK.file().then(f => f ? [f.name, f.lines, f.first.slice(0, 40)] : "no file")')
MADE = ('made',)
SAYS = V("LK.text('#dlLinkOptionsResult')")
BAND = V("LK.text('.pnb-snaphdr-title') + ' / ' + document.body.classList.contains('snapshot-comparison-active')")
IN7 = rx(r'^The snapshot on screen: September close, taken .+Everyone gets these rows, for as long as the snapshot exists\.')
# a file: the snapshot's own rows, with its filter and the sort of its table
case('w3-file', 'id=lrfix&snap=7', [('dialog', N, FL(), every(IN7, no(rx('Query prompts|At most 200 rows')))), ('link', N, CF, rx(r'^\?id=lrfix&snap=7&download=csv')), ('says', N, SAYS, rx(r'Downloads the snapshot September close\.')),
     ('its rows', N, MADE, {'dl': rx('^Your download has started'), 'runs': 0}), ('its name', N, FILE, rx(r'_snapshot_2026-10-01'))], snaps=SNAPS, state=st(sql(COL), {'noLimit': False}))
case('w3-file-off', 'id=lrfix&snap=7', [('dialog', N, FL(), IN7), ('unticked', N, V("(async () => { LK.click('#dlLinkSnap'); await LK.sleep(400); return LK.text('#dlLinkOptionsBody'); })()"),
     every(rx(r'Not in the link: everyone gets the report.s rows, as they are when the link is opened\.'), rx('Query prompts'), rx('At most 200 rows'))), ('link', False, CF, rx(r'^\?id=lrfix&download=csv'))],
     snaps=SNAPS, state=st(sql(COL), {'noLimit': False}))
# ...also when it was loaded in place, and as its own table stands: filtered and sorted there
IN = lambda id: V("LK.loadSnap('%s').then(() => document.body.classList.contains('viewing-snapshot') || !!LK.text('.pnb-snaphdr-title'))" % id)
case('w3-place', 'id=lrfix', [('loaded', False, IN(7), True), ('dialog', N, FL(), IN7), ('link', N, CF, '?id=lrfix&snap=7&download=csv')], snaps=SNAPS)
OPENS = "V_STATUS = //Open//"
case('w3-asis', 'id=lrfix&snap=7&sort=V_NAME%7Cdesc', [('sorted', False, "LK.sortBy('V_AMOUNT')", {}), ('filtered', False, "LK.filter('%s')" % OPENS, {'shown': 20}), ('dialog', N, FL(), rx('The snapshot on screen')),
     ('link', N, CF, '?id=lrfix&snap=7&download=csv&search=%s&sort=V_AMOUNT' % OPENS), ('the same rows', N, MADE, {'dl': rx('^Your download has started'), 'runs': 0}), ('file', N, FILE, ['Lazy_rows_fixture_snapshot_2026-10-01.csv', 42, '47,ID-1047,Juliet Lima,$847.65,4/18/2022'])], snaps=SNAPS)
# a report's answers are not asked for a snapshot, but its texts read those of the address
case('w3-answer', 'id=lrfix&snap=7&College=12', [('dialog', N, FL(), every(IN7, no(rx('Query prompts')))), ('link', N, CF, '?id=lrfix&snap=7&download=csv&College=12')], snaps=SNAPS, state=sql(COL))
# another report's snapshot: its own link, and no choice
case('w3-other', 'id=lrfix', [('loaded', False, IN(9), True), ('dialog', N, FL(), rx('^The snapshot on screen: Another report')), ('no choice', N, V("document.getElementById('dlLinkSnap').disabled"), True), ('link', N, CF, '?id=other&snap=9&download=csv')],
     snaps=st(SNAPS, {'9': dict(S7, name='Another report', report='other')}))
# one that only this browser has: the dialog and Share say that the link leads elsewhere
TAKE = V('(async () => {' + PRESS + ' await LK.until(() => localStorage.getItem("penumbra_data_snapshots"), 6000); return !!localStorage.getItem("penumbra_data_snapshots"); })()')
NOTSNAP = r'Not this snapshot\. It is kept in this browser only, so the link leads to the report.s own rows, as they are when it is opened\. To link to the snapshot, copy it to the server first \(. Copy to server, in Data snapshots\)\.'
LAST = V('LK.state().notices.slice(-1)[0] || ""')
case('w3-local', 'id=lrfix', [('taken', False, TAKE, True), ('loaded', False, IN('local'), True), ('dialog', N, FL(), rx('^' + NOTSNAP)), ('link', False, CF, '?id=lrfix&download=csv'),
     ('full screen', False, V("(async () => { window.openChartCarousel(null, {}); await LK.sleep(1500); return LK.copyShow(); })()"), '?id=lrfix&fullscreen=true&fspages=1'), ('said', N, LAST, rx(r'^NOTICE: Link copied\. ' + NOTSNAP)),
     ('share', False, SH, rx(r'^\?id=lrfix&view=')), ('said too', N, LAST, rx(NOTSNAP))], snaps=SNAPS, role='editor', state={'reportSnippet': SLD['reportSnippet'] + "\naction(trigger, 'Go now', 'snapshot_create')"})
# full screen and Share
case('w3-show', 'id=lrfix&snap=7&fullscreen=true', [('link', N, CS, '?id=lrfix&snap=7&fullscreen=true&fspages=1'), ('opens', N, MADE, {'runs': 0}), ('the snapshot', N, BAND, 'September close / false')], snaps=SNAPS, state=SLD)
case('w3-share', 'id=lrfix&snap=7', [('link', N, SH, '?id=lrfix&snap=7'), ('said', N, LAST, rx(r'SUCCESS: Sharable link copied to clipboard and opened in a new tab ?A link to this snapshot\. Anyone who can open the report sees these rows, for as long as the snapshot exists\.')),
     ('opens', N, MADE, {'runs': 0, 'total': 60})], snaps=SNAPS, role='editor')
case('w3-share-asis', 'id=lrfix', [('loaded', False, IN(7), True), ('filtered', False, "LK.filter('%s')" % OPENS, {'shown': 20}), ('link', N, SH, '?id=lrfix&snap=7&search=' + OPENS), ('said', N, LAST, rx(r'A link to this snapshot, with your filter\.')),
     ('the same rows', N, MADE, {'runs': 0, 'shown': 20})], snaps=SNAPS, role='editor')
case('w3-share-live', 'id=lrfix', [('link', False, SH, rx(r'^\?id=lrfix&view=')), ('said', False, LAST, every(rx('^SUCCESS: Sharable link'), no(rx('snapshot'))))], snaps=SNAPS, role='editor')
# a snapshot in the report's own view
case('w3-own', 'id=lrfix&snap=7&snapview=report', [('drawn', False, None, {'view': 'grouped'}), ('dialog', N, FL(), IN7), ('link', N, CF, '?id=lrfix&snap=7&snapview=report&download=csv'),
     ('not when its groups are gone', N, V("(async () => { window.Penumbra.headerMenu.ungroup(); await LK.sleep(600); await LK.fileLink('csv'); return LK.copyFile(); })()"), '?id=lrfix&snap=7&download=csv')], snaps=SNAPS, state={'groupBy': 'V_STATUS'})
# the answers: one that the address gave to a hidden question, one left blank on purpose; each link is opened by somebody else
HID, HIDQ = '[PROMPT;hidden;name=record_id;forcedefault=P12345]', '[PROMPT;hidden;name=record_id]'
ALLC = '[PROMPT; name=College; type=select; message=Pick a college; options=All of them:,Sciences:11,Design:12]'
SHOW = V("(async () => { window.openChartCarousel(null, {}); await LK.sleep(1500); return LK.copyShow(); })()")
NOPICK = "(async () => { await LK.type([]); await LK.press('ok'); })()"
CMPD = V('LK.cmp()')
case('w3-hid-file', 'id=lrfix&record_id=P99999', [('dialog', N, FL(), rx(r'record_id.*Embed the answer in this page.s address: P99999')), ('link', N, CF, '?id=lrfix&download=csv&record_id=P99999'), ('opens', False, MADE, {'runs': 1, 'ask': None}), ('its rows', N, SENT, rx('P99999'))], state=sql(HID))
case('w3-hidq-file', 'id=lrfix&record_id=P99999', [('dialog', N, FL(), rx(r'P99999.*Leave it out \(a hidden question, never asked: the report uses its own value\)')), ('link', N, CF, '?id=lrfix&download=csv&record_id=P99999')], state=sql(HIDQ))
case('w3-hid-none', 'id=lrfix', [('dialog', False, FL(), no(rx('record_id'))), ('link', False, CF, '?id=lrfix&download=csv')], state=sql(HID))
case('w3-hid-show', 'id=lrfix&record_id=P99999&fullscreen=true', [('link', N, CS, '?id=lrfix&fullscreen=true&fspages=1&record_id=P99999'), ('opens', False, MADE, {'runs': 1}), ('its rows', N, SENT, rx('P99999'))], state=st(sql(HID), SLD))
case('w3-hid-cmp', 'id=lrfix&record_id=P99999&snapcmp=7&snapkeys=V_ID', [('compared', False, CMPD, rx('Unchanged Rows')), ('link', N, CC, every(rx(r'^\?id=lrfix&snapcmp=7'), rx('&record_id=P99999(&|$)'))), ('opens', False, MADE, {'runs': 1}), ('its rows', N, SENT, rx('P99999'))],
     state=sql(HID), snaps=SNAPS, quiet=True)
case('w3-none-file', 'id=lrfix', [('none picked', False, NOPICK, {'ask': None, 'runs': 1}), ('dialog', N, FL(), rx('Embed my current answer: left blank')), ('link', N, CF, '?id=lrfix&download=csv&colleges='), ('says', N, SAYS, rx(r'Embedded answers: .*colleges.*\(blank\)')),
     ('opens', N, MADE, {'ask': None, 'runs': 1, 'dl': rx('^Your download has started')})], state=sql(MUL))
case('w3-blank-file', 'id=lrfix', [('all', False, "(async () => { await LK.type(''); await LK.press('ok'); })()", {'ask': None, 'runs': 1}), ('dialog', N, FL(), rx('Embed my current answer: All of them')), ('link', N, CF, '?id=lrfix&download=csv&College='), ('says', N, SAYS, rx('All of them')),
     ('opens', N, MADE, {'ask': None, 'runs': 1})], state=sql(ALLC))
case('w3-none-show', 'id=lrfix', [('none picked', False, NOPICK, {'ask': None, 'runs': 1}), ('link', N, SHOW, '?id=lrfix&fullscreen=true&fspages=1&colleges='), ('opens', N, MADE, {'ask': None, 'runs': 1})], state=st(sql(MUL), SLD))
case('w3-none-cmp', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('none picked', False, NOPICK, {'ask': None}), ('compared', False, CMPD, rx('Unchanged Rows')), ('link', N, CC, rx('&colleges=(&|$)')), ('opens', N, MADE, {'ask': None, 'runs': 1})], state=sql(MUL), snaps=SNAPS, quiet=True)
# a follow-up question that this run did not ask (a shared view answers the one before it): the reader's own answer stays out of every link, and the link's page has nothing to say
from cases_two import fol, view
BOTH = "(async () => { await LK.type('PI'); await LK.press('ok'); await LK.sleep(500); await LK.type('Nora'); await LK.press('ok'); await LK.settled(); })()"
VW = view(s=OPENS)
THEN = [('both', False, BOTH, {'chips': ['Look by: PI', 'PI name: Nora'], 'runs': 1}), ('a shared view without it', False, ('open', None, 'id=lrfix&view=' + VW + '&ask=DEPT'), {'ask': None, 'runs': 1}),
        ('mine is kept', False, V('LK.kept()'), {'Look by': 'PI', 'PI name': 'Nora'})]
case('w3-follow', 'id=lrfix', THEN + [('dialog', N, FL(), no(rx('Nora'))), ('file', N, CF, '?id=lrfix&download=csv&search=' + OPENS + '&ask=DEPT'), ('full screen', N, SHOW, '?id=lrfix&fullscreen=true&fspages=1&search=' + OPENS + '&ask=DEPT'),
     ('opens', False, MADE, {'ask': None, 'runs': 1, 'chips': ['Look by: Department [link]']}), ('quiet', False, NONE, [])], state=st(fol('ask:PI'), SLD))
case('w3-follow-cmp', 'id=lrfix', THEN + [('compared', False, ('open', None, 'id=lrfix&view=' + VW + '&ask=DEPT&snapcmp=7&snapkeys=V_ID'), {'ask': None, 'runs': 1}), ('link', N, CC, every(rx('^[?]id=lrfix&snapcmp=7'), rx('&ask=DEPT'), no(rx('Nora'))))],
     state=fol('ask:PI'), snaps=SNAPS, quiet=True)
# a comparison, and an earlier version: no link can carry them, and the dialog says so
case('w3-cmp-file', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('compared', False, CMPD, rx('Unchanged Rows')), ('dialog', N, FL(), rx(r'^Not this comparison\. A comparison cannot be downloaded by a link: this one downloads the report.s own rows\.')), ('link', None, CF, '?id=lrfix&download=csv')], snaps=SNAPS, quiet=True)
case('w3-asof-file', ASOF, [('dialog', N, FL(), rx(r'^Not this earlier version\. The link leads to the report as it is today\.')), ('link', False, CF, rx(r'^\?id=lrfix&download=csv'))], role='editor', state=LIVEST, old=OLDST)
case('w3-asof-show', ASOF, [('link', False, SHOW, rx(r'^\?id=lrfix&fullscreen=true&fspages=1')), ('said', N, LAST, rx(r'^NOTICE: Link copied\. Not this earlier version\. The link leads to the report as it is today\.'))], role='editor', state=st(LIVEST, SLD), old=st(OLDST, SLD))
# a forced default that the address's answer beat on this page; without one it stays the report's own
FY = '[PROMPT; name=fy; type=text; message=Fiscal year; forcedefault=2027]'
case('w3-forced', 'id=lrfix&fy=2026', [('dialog', None, FL(), rx('Embed my current answer: 2026')), ('link', N, CF, '?id=lrfix&download=csv&fy=2026'), ('its rows', False, MADE, {'runs': 1}), ('sent', N, SENT, rx('2026'))], state=sql(FY))
case('w3-forced-own', 'id=lrfix', [('dialog', False, FL(), rx('Use the report.s forced default: 2027')), ('link', False, CF, '?id=lrfix&download=csv')], state=sql(FY))
# an evergreen link has no date in it that was worked out today
ROLL = '[PROMPT; name=from_date; type=date; message=Starts on; default=first day of last month]'
case('w3-ever', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('asked', False, "(async () => { await LK.press('ok'); await LK.settled(); })()", {'ask': None, 'runs': 1}), ('link', N, CE, every(rx(r'^\?id=lrfix&snapcmp='), no(rx('from_date'))))], state=sql(ROLL), snaps=SNAPS, quiet=True)
# a report that was never saved, a filter too long for a link, a text typed and never run
import zlib as _z, base64 as _b, json as _j, urllib.parse as _u
def PACK(o): return _u.quote(_b.b64encode(_z.compress(_j.dumps(o).encode('utf-8'))).decode('ascii'), safe='')
case('w3-unsaved', 'state=' + PACK({'query': 'SELECT * FROM LR_FIXTURE', 'noLimit': True, 'reportSnippet': SLD['reportSnippet']}), [('no link', N, SHOW, None), ('said', N, LAST, rx(r'^NOTICE: Save this report first so it has a shareable id, then copy the link\.'))], noState=True, role='editor')
LONG = "LK.filter(Array.from({length: 60}, (x, i) => \"V_ID = '\" + (2026000001 + i) + \"'\").join(' or ') + \" or V_STATUS = //Open//\")"
case('w3-long', 'id=lrfix', [('filtered', False, LONG, {'shown': 21}), ('link', N, SHOW, '?id=lrfix&fullscreen=true&fspages=1'), ('said', N, LAST, rx(r'^NOTICE: Link copied\. The filter is not in the link: with it the link would be too long\.'))], state=SLD)
TYPED = "(() => { const b = document.getElementById('tableSearch'); b.value = 'V_STATUS = //Closed//'; })()"
case('w3-typed', 'id=lrfix', [('filtered', False, "LK.filter('%s')" % OPENS, {'shown': 21}), ('typed', False, V("(() => { %s; return document.getElementById('tableSearch').value; })()" % TYPED), 'V_STATUS = //Closed//'),
     ('file', N, V("LK.fileLink('csv').then(() => LK.copyFile())"), '?id=lrfix&download=csv&search=' + OPENS), ('full screen', N, SHOW, '?id=lrfix&fullscreen=true&fspages=1&search=' + OPENS)], state=SLD)

# ---- 17. journal=1, the link of a mention mail: the journal opens once the first run is over, whatever it brought -------------------------------------------------
JRN = {'viewOptions': {'journalEnabled': True, 'journalKeyColumns': ['V_ID']}}
def JO(ms=0): return V('(async () => { await LK.sleep(%d); return window.__journal || 0; })()' % ms)      # run.py's stand-in for the journal's file counts its openings
JOFF = r"^This link should open this report's journal, but the journal is switched off\."
case('j3-rows', 'id=lrfix&journal=1', [('opens', False, JO(2500), 1), ('once', False, JO(3000), 1)], state=JRN, jbtn=True)
case('j3-empty', 'id=lrfix&journal=1', [('opens', N, JO(2500), 1), ('says nothing', False, NONE, [])], state=JRN, answer={'data': []}, jbtn=True)
case('j3-slow', 'id=lrfix&journal=1', [('opens', N, JO(2500), 1)], state=JRN, slow=12000, jbtn=True)
case('j3-ask', 'id=lrfix&journal=1', [('waits', False, JO(13500), 0), ('answered', False, "(async () => { await LK.type('12'); await LK.press('ok'); })()", {'runs': 1}), ('opens', N, JO(1500), 1)], state=st(sql(COL), JRN), jbtn=True)
case('j3-cancel', 'id=lrfix&journal=1', [('cancelled', False, "LK.press('cancel')", {'runs': 0}), ('opens', N, JO(2500), 1)], state=st(sql(COL), JRN), jbtn=True)
case('j3-off', 'id=lrfix&journal=1', [('said', N, NOTE, rx(JOFF)), ('none', False, JO(), 0)], jbtn=True)
case('j3-off-empty', 'id=lrfix&journal=1', [('said', N, NOTE, rx(JOFF))], answer={'data': []}, jbtn=True)
case('j3-peek', 'id=lrfix&journal=1', [('its editors', False, JO(2500), 1), ('says nothing', False, NONE, [])], role='editor', vars={'journalAccess': True}, jbtn=True)
case('j3-snap', 'id=lrfix&snap=7&journal=1', [('opens', None, JO(3500), 1)], state=JRN, snaps=SNAPS, jbtn=True)
case('j3-cmp', 'id=lrfix&snapab=7,8&snapkeys=V_ID&journal=1', [('opens', None, JO(3500), 1)], state=JRN, snaps=SNAPS, quiet=True, jbtn=True)
case('j3-frame', 'id=lrfix&embed=1&journal=1', [('opens', False, JO(2500), 1)], state=JRN, body='embed-view', jbtn=True)      # its toolbar is there
case('j3-frame-head', 'id=lrfix&embed=1&eview=header&journal=1', [('none', None, JO(3000), 0)], state=JRN, body='embed-view embed-only-header', jbtn=True)
case('j3-file', 'id=lrfix&download=csv&journal=1', [('none', N, JO(3000), 0), ('the file', False, None, {'dl': rx('^Your download has started')})], state=JRN, jbtn=True)
case('j3-not', 'id=lrfix', [('none', False, JO(3000), 0)], state=JRN, jbtn=True)
case('j3-gone', 'id=nope&journal=1', [('none', False, JO(3000), 0), ('says nothing', False, NONE, [])], miss='not_found', quiet=True, jbtn=True)

# ---- 14 and 20, more ways to the same place -------------------------------------------------------------------------------------------------------------
# a report's own button switches the row height, or the theme
GO = "(async () => { %s await LK.sleep(900); })()" % cases_two.PRESS
case('o3-height-button', 'id=lrfix&rowheight=false', [('pressed', False, GO, {}), ('switched', False, HGT, ['one height', '{"lrfix":true}']), AFTER(['one height', '{"lrfix":true}'])], state={'reportSnippet': "action(trigger, 'Go now', 'rowexpand')"})
case('o3-look-button', 'id=lrfix&theme=ember&density=compact', [('pressed', False, GO, {}), ("the button's", N, LOOKS, ['Cyanotype / ' + ALLT, 'Compact / From this link · ' + ALLD, 'theme-dark-blue density-compact']),
     ('also after a run', N, V('LK.run().then(() => %s)' % LOOKS[1]), ['Cyanotype / ' + ALLT, 'Compact / From this link · ' + ALLD, 'theme-dark-blue density-compact'])], state={'reportSnippet': "action(trigger, 'Go now', 'theme|dark-blue')"})
# the chip of an editor's unsaved changes: the link sets the row height again at the next reload
CHIP = V("LK.sleep(900).then(() => (b => b && !b.hidden ? b.textContent : 'none')(document.getElementById('pnbDirtyBadge')))")
CRUMB = '<nav><span class="pnb-crumb"><span id="pnbCrumbReport">x</span></span></nav>'
case('o3-height-chip', 'id=lrfix&rowheight=false', [('none', False, CHIP, 'none'), ('key', False, KEYH, {}), ('not kept', False, CHIP, 'Unsaved changes')], role='editor', state={'rowExpandDefault': False}, box=CRUMB)
case('o3-height-chip-own', 'id=lrfix', [('none', False, CHIP, 'none'), ('key', False, KEYH, {}), ('kept', False, CHIP, 'Unsaved layout')], role='editor', state={'rowExpandDefault': False}, box=CRUMB)
# Quick actions names the density on screen, not the one its list was last set to
PALD = V("(async () => { window.PenumbraPalette.boot.load(); await LK.until(() => window.PenumbraPalette.ready, 9000); window.PenumbraPalette.open('density'); await LK.sleep(700); return window.PenumbraPalette.rows().map(r => r.text + (r.sub ? ' (' + r.sub + ')' : '')).filter(t => t.startsWith('Density: ')); })()")
case('o3-palette', 'id=lrfix&density=compact', [('now', N, PALD, rx('Compact.*now'))], pal=True)

# an adjustable value moved on an earlier version's page stays there
ADJ = {'calcColumns': [{'name': 'RATED', 'formula': '{V_AMOUNT} * {@RATE}', 'input': {'name': 'RATE', 'value': 2, 'min': 0, 'max': 9, 'step': 1}}]}
RATE = V("LK.sleep(700).then(() => window.PenumbraCalc.inputs().RATE.value)")
case('a3-adjust', ASOF, [('as the report has it', False, RATE, 2), ('moved', False, DO("window.PenumbraCalc.setInput('RATE', 5)"), {}), ('seen', False, RATE, 5), ('kept nowhere', N, KEPTNOW, ''), LIVEP, ('as it was', N, RATE, 2)], role='editor', state=dict(LIVEST, **ADJ), old=dict(OLDST, **ADJ))
case('a3-adjust-live', 'id=lrfix', [('moved', False, DO("window.PenumbraCalc.setInput('RATE', 5)"), {}), ('kept', False, KEPTNOW, rx('RATE')), LIVEP, ('still there', False, RATE, 5)], role='editor', state=dict(LIVEST, **ADJ))
# ---- what an independent review of the build brought up (2026-12-08) ---------------------------------------------------------------------------------------
HOPEN = 'search=V_STATUS%20%3D%20//Open//'
# 8. behind the #: one of the app's own places ("Skip to report results" leaves one), or nothing, is no part of a text; a parameter after it is the link's
case('s2-hash-app', 'id=lrfix&' + HOPEN + '#table-view-container&rows=10', [('both', N, None, {'search': 'V_STATUS = //Open//', 'sel': '10', 'hash': ''}), ('quiet', False, NONE, [])])
case('s2-hash-app-id', 'id=lrfix#table-view-container&' + HOPEN, [('used', N, None, {'search': 'V_STATUS = //Open//', 'shown': 21, 'hash': ''})])
case('s2-hash-bare', 'id=lrfix#&rows=10', [('used', N, None, {'sel': '10', 'addr': '?id=lrfix&rows=10', 'hash': ''})])
case('s2-hash-bare-text', 'id=lrfix&' + HOPEN + '#&rows=10', [('both', N, None, {'search': 'V_STATUS = //Open//', 'sel': '10', 'hash': ''})])
case('s2-hash-empty', 'id=lrfix&search=#table-view-container', [('no text', False, None, {'search': '', 'shown': 60, 'hash': '#table-view-container'}), ('quiet', False, NONE, [])])
case('s2-hash-amp', 'id=lrfix#rows=10&sort=V_NAME', [('both', N, None, {'sel': '10', 'sort': ['V_NAME'], 'hash': ''})])
# a snapshot without the link's sort column: the live table takes the sort when the snapshot is left, and the address keeps it
NONAME = {'9': {'js': 'return R.map(r => { const c = Object.assign({}, r); delete c.V_NAME; return c; })', 'name': 'Without names', 'at': '2026-11-02 10:00:00', 'by': 'jdoe'}}
# (snaphdr3, 2026-12-12: the header's View live data is gone - its name opens the live report in a fresh load. The status bar's
# Return to live data still leaves in place, which is what these cases are about.)
GOLIVE = '(async () => { (document.querySelector("#sbSnapRestore") || document.querySelector("#snapshotCautionIcon")).click(); await LK.until(() => window.__queries.length, 8000); await LK.sleep(900); await LK.settled(); })()'
case('u3-snap-sort', 'id=lrfix&snap=9&sort=V_NAME%7Cdesc', [('left', False, GOLIVE, {'sort': ['V_NAME desc']}), ('stays', False, ADDR, '?id=lrfix&sort=V_NAME|desc'), ('sorted', False, "LK.sortBy('V_AMOUNT')", {}), ('gone', N, ADDR, '?id=lrfix')], snaps=NONAME)
# the new tab of Load As View does not take the shared view along
TAB = V('(async () => { window._pnbOpenTabOrNotice = (e, u) => { window.__tab = u; return true; }; document.querySelector("#snapOpenInNewTab").checked = true; await LK.loadSnap(7); return decodeURIComponent((window.__tab || "none").replace(/^[^?]*/, "")); })()')
case('p2-snap-tab', 'id=lrfix&rows=50&view=' + view(s='V_STATUS = //Open//'), [('its own', N, TAB, '?id=lrfix&rows=50&snap=7')], snaps=SNAPS)

# 9. "Rows per group" in a comparison is the comparison's own: the report's table under it, its Rows and the toolbar stay as they are
from cases_two import BIGS, grp, OPEN, END, TITLE
CMPBAR = '[LK.text("#resultCount"), document.querySelector("#rowsPerPageSelector").value, localStorage.getItem("penumbra_report_preferences"), getComputedStyle(document.querySelector("#paginatorContainer")).visibility]'
def PICK(v): return V('(async () => { var s = document.querySelector("#pnbGcapRowsSel"); s.value = "%s"; s.dispatchEvent(new Event("change", { bubbles: true })); await LK.sleep(900); return %s; })()' % (v, CMPBAR))
def ROWS(v): return V('(async () => { window.jQuery("#rowsPerPageSelector").val("%s").trigger("change"); await LK.sleep(900); return %s; })()' % (v, CMPBAR))      # as Quick actions does it
PAGER = V('LK.endCmp().then(() => [document.querySelector("#rowsPerPageSelector").value, !!document.querySelector("#paginationControls").getClientRects().length, document.querySelector("#pnbGcapRows").getClientRects().length])')
case('k2-pick', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('before', False, V('LK.sleep(300).then(() => %s)' % CMPBAR), ['2,060 total rows, in 4 categories', '200', None, 'visible']), ('big', N, grp('Unchanged Rows', OPEN), {'rows': 200}),
     ('500', N, PICK('500'), ['2,060 total rows, in 4 categories', '200', None, 'visible']), ('drawn', N, grp('Unchanged Rows'), {'rows': 500, 'list': '500'}),
     ('tip', N, V('document.querySelector("#pnbGcapRowsSel").title'), 'How many rows a big group shows. For this comparison only.'),
     ('all', N, PICK('all'), ['2,060 total rows, in 4 categories', '200', None, 'visible']), ('all drawn', False, grp('Unchanged Rows'), {'rows': 1872, 'bar': None}), ('closed', N, PAGER, ['200', True, 0]),
     ('the next one', False, 'LK.compare([7])', {}), ('anew', N, grp('Unchanged Rows', OPEN), {'rows': 200, 'list': '200'})], n=2000, snaps=BIGS, quiet=True)
case('k2-pick-ab', 'id=lrfix&snapab=7,8&snapkeys=V_ID', [('picked', N, V('(async () => { var a = %s, b = await (%s); return [a[0] === b[0], b[1], b[2], b[3]]; })()' % (CMPBAR, PICK('500')[1])), [True, '200', None, 'visible']),
     ('Quick actions', N, V('(async () => { var a = %s, b = await (%s); return [a[0] === b[0], b[1], b[3]]; })()' % (CMPBAR, ROWS('50')[1])), [True, '50', 'visible']), ('follow it', N, grp('Removed Rows', OPEN), {'rows': 100, 'list': '100'})], n=2000, snaps=BIGS, quiet=True)
case('k2-close-all', 'id=lrfix&snapcmp=7&snapkeys=V_ID&rows=all', [('closed', N, PAGER, ['all', True, 0]), ('every row', False, None, {'shown': 800, 'sel': 'all'})], n=800, snaps={'7': S7}, quiet=True)
# 16. a run, a snapshot or a grouping in its place: the comparison leaves the address too
case('c2-run', 'id=lrfix&snapcmp=7&snapkeys=V_ID&rows=50', [('compared', False, CMPD, rx('Unchanged Rows')), ('run', N, 'LK.run()', {'view': 'flat', 'addr': '?id=lrfix&rows=50'}), ('title', False, TITLE, no(rx('Comparison')))], snaps=SNAPS, quiet=True)
case('c2-load', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('compared', False, CMPD, rx('Unchanged Rows')), ('loaded', N, 'LK.loadSnap(8)', {'addr': '?id=lrfix', 'view': 'flat'})], snaps=SNAPS, quiet=True)
case('c2-group', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('compared', False, CMPD, rx('Unchanged Rows')), ('grouped', N, DO("window.Penumbra.groupByColumn('V_STATUS')"), {'addr': '?id=lrfix', 'view': 'grouped'})], snaps=SNAPS, quiet=True)

# 3. "Turn off the row limit and run again" keeps the filter it was offered for, also one that was typed
ONOFF = 'return String(D.noLimit) === "true" || D.noLimit === true || String(D.noLimit) === "1" ? R : R.slice(0, 200)'
PRESSCUT = '(async () => { var n = window.__queries.length; LK.click(".pnb-cut-off"); await LK.until(() => window.__queries.length > n, 8000); })()'
case('m3-typed-editor', 'id=lrfix', [('offered', N, "LK.filter('V_ID = //ID-1230//')", {'noMatch': rx('Turn off the row limit and run again')}), ('pressed', N, PRESSCUT, {'total': 260, 'shown': 1, 'search': 'V_ID = //ID-1230//', 'noMatch': ''}),
     ('a run as ever', N, 'LK.run()', {'total': 260, 'shown': 200, 'search': ''})], n=260, state=LIM, role='editor', live=ONOFF)
case('m3-typed-group', 'id=lrfix', [('offered', N, "LK.filter('V_ID = //ID-1230//')", {'noMatch': rx('Turn off the row limit and run again')}), ('pressed', N, PRESSCUT, {'view': 'grouped', 'search': 'V_ID = //ID-1230//', 'noMatch': ''})], n=260, state=dict(LIM, groupBy='V_STATUS'), role='editor', live=ONOFF)
# ...not in a comparison of two snapshots, whose rows were all there
case('m3-cut-cmp', 'id=lrfix', [('compared', False, 'LK.compare([7, 8])', {}), ('none', False, "LK.filter('V_ID = //NOSUCH//')", {'noMatch': every(rx('^Clear the filter'), no(rx('Only the first')))})], n=200, state=LIM, snaps={'7': S7, '8': S7}, quiet=True)
# a file says it once
case('m3-dl-some', 'id=lrfix&download=csv&' + SOMEQ, [('once', False, None, {'dl': every(rx(r'The file is made from the first 200 rows only\.'), no(rx('were searched')))})], n=200, state=LIM)
case('m3-dl-false', 'id=lrfix&download=csv&rowlimit=false', [('once', N, None, {'dl': every(rx(r'The file holds the first 200 rows only\.'), rx(r'rowlimit=false was not used: only the editors of this report can turn its row limit off\.'), no(rx('This page has')))})], n=200, state=LIM)

# 7. the name of a file: a comparison's has no snapshot's date, another report's snapshot goes by that report's name
NAMEOF = V('(async () => { window.__files.length = 0; window.jQuery("input[name=downloadFormat][value=csv]").prop("checked", true); window.jQuery("#confirmDownloadBtn").trigger("click"); await LK.until(() => window.__files.length, 15000); return window.__files[0].name; })()')
case('g2-cmp-name', 'id=lrfix&snap=8', [('snapshot', N, NAMEOF, rx(r'^Lazy_rows_fixture_snapshot_2026-11-02\.csv$')), ('compared', False, 'LK.compare([7, 8])', {}), ('comparison', False, NAMEOF, every(rx(r'\.csv$'), no(rx('2026-11-02'))))], snaps=SNAPS, quiet=True)
case('g2-other-name', 'id=lrfix', [('loaded', False, IN(9), True), ('its own', N, NAMEOF, rx(r'^Another_title_snapshot_2026-10-01\.csv$'))], snaps=st(SNAPS, {'9': dict(S7, name='Another report', report='other', title='Another title')}))
# ...made only when the snapshot is there: the page was quiet for a moment while a script came
case('g2-late', 'id=lrfix&snap=8&download=csv', [('its rows', None, None, {'files': rx(r'_snapshot_2026-11-02\.csv$'), 'runs': 0, 'dl': rx('^Your download has started')})], snaps=SNAPS, late=['pako', 2.5], early='window.pako = undefined;', snapMs=900, alerted=None)

# 11. the dialog of a download link: the snapshot's box leaves the other choices as they were
PICKS = V('''(async () => { var q = s => document.querySelector(s), now = () => [q("#dlLinkSnap").checked, q("#dlLinkSearch").checked, q("#dlLinkTheme").value], out = [];
  await LK.fileLink("xls"); q("#dlLinkSearch").click(); q("#dlLinkTheme").value = "theme-ember"; q("#dlLinkSnap").click(); await LK.sleep(300); out.push(now());
  q('[name="dlp_0"][value="current"]').click(); q("#dlLinkSnap").click(); await LK.sleep(300); out.push(now()); q("#dlLinkSnap").click(); await LK.sleep(300); out.push(q('[name="dlp_0"]:checked').value); return out; })()''')
case('w3-file-picks', 'id=lrfix&snap=7&College=12', [('filtered', False, "LK.filter('%s')" % OPENS, {'shown': 20}), ('stay', N, PICKS, [[False, False, 'theme-ember'], [True, False, 'theme-ember'], 'current'])], snaps=SNAPS, state=sql(COL))

# 14. an earlier version's page: Clear All names what is stored, and the my view chip's Reset clears it there
CLEARS = V("(async () => { var c = window.confirm, t = 'nothing asked'; window.confirm = function (x) { t = x; return false; }; window.jQuery('#spClearStorage').trigger('click'); await LK.sleep(300); window.confirm = c; return t; })()")
ONLYLAY = {'penumbra_column_prefs': {'lrfix': {k: MINE14['penumbra_column_prefs']['lrfix'][k] for k in ('order', 'visible', 'isNumVisible')}}}
case('a3-clear', ASOF, [('names it', False, CLEARS, rx('Column layout and order'))], role='editor', state=LIVEST, old=OLDST, ls=ONLYLAY)
HIDEIT = "var A = window.Penumbra.headerMenu, l = A.layout(); l.cols.filter(c => c.colName === 'V_NAME')[0].visible = false; A.applyLayout(l)"
case('a3-clear-hid', ASOF, [('hidden', False, DO(HIDEIT), {}), ('none stored', N, CLEARS, 'nothing asked')], role='editor', state=LIVEST, old=OLDST)
MYKEYS = V("Object.keys(JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}').lrfix || {}).sort()")
RESET = V("(window.jQuery('#sbCustomColsReset').trigger('click'), 'pressed')")
WITHLAY = {'penumbra_column_prefs': {'lrfix': dict(MINE14['penumbra_column_prefs']['lrfix'], lay={'m': 'group', 'g': {'by': 'V_STATUS'}}, hdr=1), 'other': {'frozen': 2}}}
case('a3-reset', ASOF, [('pressed', False, RESET, 'pressed'), ('again', False, ('open', None, ASOF), {}), ('cleared', N, MYKEYS, ['isNumVisible', 'lay', 'order', 'visible']), ('my width', False, WID, no(333))], role='editor', state=LIVEST, old=OLDST, ls=WITHLAY)
case('a3-reset-live', 'id=lrfix', [('pressed', False, RESET, 'pressed'), ('again', False, ('open', None, 'id=lrfix'), {}), ('cleared', False, MYKEYS, [])], role='editor', state=LIVEST, ls=WITHLAY)

# 5. other rows opened while the report's first run is still going: its calculated column stays out of them
SHOWROWS = BEGUN + 'var a = document.createElement("a"); a.className = "pnb-paste-show"; a.setAttribute("data-name", "OTHER_ROWS"); document.body.appendChild(a); a.click();'
case('l3-import', 'id=lrfix', [('then rows', False, None, {'total': 60, 'runs': 2}), ('its columns', False, V("Array.from(document.querySelectorAll('#tableHeader th')).map(t => t.getAttribute('data-colname')).filter(n => n === 'TWICE' || n === 'V_AMOUNT')"), ['V_AMOUNT'])],
     state=LAYS, role='editor', slow=[9000, 0], early=SHOWROWS)
# ...a Save made before it ends keeps the report's calculated columns
SAVED = V("LK.until(() => window.__st, 15000).then(() => LK.sleep(300)).then(() => [(window.__st.calcColumns || []).map(c => c.name + (c.input ? ' ' + c.input.value : '')), window.__st.visibleColumns.join(' ')])")
case('s3-run-save', 'id=lrfix', [('kept', N, SAVED, [['TWICE'], '# 0 1 2 3 4 5 20']), ('on screen', False, COLS, rx(' TWICE$'))], state=LAYS, role='editor', slow=[7000], early=BEGUN + "await LK.openSave(); window.__st = await LK.save('lrfix');")
RATES = dict(LIVEST, **ADJ)
case('s3-run-late', 'id=lrfix', [('kept', False, SAVED, [['RATED 2'], '# 0 1 2 3 4 5 6 7 20']), ('its list', N, V('window.__lst'), rx('^RATE 2 .+ 5 as the default -$'))], state=RATES, role='editor', slow=[6000], ls={'penumbra_calc_inputs': {'lrfix': {'RATE': 5}}},
     early=BEGUN + "await LK.openSave(); await LK.openSave(); window.__lst = LK.lists(); await LK.until(() => document.querySelectorAll('#resultsTable tbody tr').length > 5, 15000); await LK.sleep(900); window.__st = await LK.save('lrfix');")

# 6. a link's sort leaves the editor's own kept grouping out of the page, and a save there leaves it in the browser
KEPTG = {'penumbra_column_prefs': {'lrfix': {'lay': {'m': 'group', 'g': {'by': 'V_STATUS'}}}}}
LAYNOW = V("((JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}').lrfix || {}).lay || {}).m || ''")
SAVEIT = "(async () => { await LK.openSave(); await LK.save('lrfix'); })()"
case('s3-kept', 'id=lrfix&sort=V_NAME%7Cdesc', [('flat', False, None, {'view': 'flat', 'sort': ['V_NAME desc']}), ('saved', False, SAVEIT, {}), ('still there', N, LAYNOW, 'group')], role='editor', state=OWN, ls=KEPTG)
case('s3-kept-new', 'id=lrfix&sort=V_NAME%7Cdesc', [('grouped', False, DO("window.Penumbra.groupByColumn('H_GROUP')"), {'view': 'grouped'}), ('saved', False, SAVEIT, {}), ('the report has it', False, LAYNOW, '')], role='editor', state=OWN, ls=KEPTG)
case('s3-kept-plain', 'id=lrfix', [('grouped', False, None, {'view': 'grouped'}), ('saved', False, SAVEIT, {}), ('the report has it', False, LAYNOW, '')], role='editor', state=OWN, ls=KEPTG)

# ---- the review of the answers: what was saved or stands in the report, lists that take their time, what the report understands by itself --------------------
from cases_two import PI, PEOPLE, SEL, MSE, KEY, KEYED, SENT, who
import datetime
from cases import DAT
def PUT(v): return DO("const k = Object.keys(localStorage).filter(x => /^penumbra_prompt/.test(x))[0], o = JSON.parse(localStorage.getItem(k)); o.value = o.display = '%s'; localStorage.setItem(k, JSON.stringify(o))" % v)
def GIVE(t): return '(async () => { await LK.type("%s"); await LK.press("ok"); })()' % t
PICKED = ('mine', False, GIVE('01-JUL-24'), {'chips': ['Starts on: 01-JUL-24'], 'runs': 1})
# a date that the box once kept although it is none, or two: asked for, not left to the server's guess
case('d2-saved', 'id=lrfix', [PICKED, ('put', False, PUT('June 30'), {}), ('asked', N, ('open', None, 'id=lrfix'), {'ask': rx('Starts on'), 'runs': 0}), ('given', N, GIVE('2025-07-13'), {'chips': ['Starts on: 13-JUL-25'], 'runs': 1}),
                              ('after', False, ('open', None, 'id=lrfix'), {'ask': None, 'runs': 1})], state=sql(DAT))
case('d2-saved-fine', 'id=lrfix', [PICKED, ('put', False, PUT('07/13/2025'), {}), ('used', False, ('open', None, 'id=lrfix'), {'ask': None, 'runs': 1}), ('rolling', False, PUT('TODAY-30'), {}), ('used too', False, ('open', None, 'id=lrfix'), {'ask': None, 'runs': 1})], state=sql(DAT))
DTA = DAT.replace(']', '; autofill=T.D]')
case('d2-saved-min', 'id=lrfix', [PICKED, ('put', False, PUT('min'), {}), ('used', False, ('open', None, 'id=lrfix'), {'ask': None, 'runs': 1})], state=sql(DTA), range={'min': '2020-01-05', 'max': '2026-02-03'})
DDF = DAT.replace(']', '; default=01-JUL-24]')
case('d2-saved-back', 'id=lrfix', [('mine', False, GIVE('02-JUL-24'), {'runs': 1}), ('put', False, PUT('June 30'), {}), ('asked', N, ('open', None, 'id=lrfix&from_date=13-07-2025'), {'askNote': rx('is not a date'), 'runs': 0}),
                                   ('cancel', N, 'LK.press("cancel")', {'chips': ['Starts on: 01-JUL-24'], 'ask': None, 'runs': 1})], state=sql(DDF))
case('d2-saved-mine', 'id=lrfix', [('mine', False, GIVE('02-JUL-24'), {'runs': 1}), ('asked', N, ('open', None, 'id=lrfix&from_date=13-07-2025'), {'askNote': rx('is not a date'), 'runs': 0}), ('cancel', N, 'LK.press("cancel")', {'chips': ['Starts on: 02-JUL-24'], 'runs': 1})], state=sql(DDF))
# the report's own answer, however it is written there: the server has always read it
case('d2-odd', 'id=lrfix', [('ok', False, 'LK.press("ok")', {'ask': None, 'runs': 1}), ('sent', False, SENT, rx('31-12-2025')), ('again', False, 'LK.run()', {'ask': None, 'runs': 2}), ('after', False, ('open', None, 'id=lrfix'), {'ask': None, 'runs': 1})],
     state=sql(DAT.replace(']', '; default=31-12-2025]')))
case('d2-odd-forced', 'id=lrfix', [('used', False, None, {'ask': None, 'runs': 1}), ('again', False, 'LK.run()', {'ask': None, 'runs': 2}), ('sent', False, SENT, rx('31-12-2025')), ('its box', False, 'LK.chip()', {'askHas': '31-12-2025'}), ('taken', False, 'LK.press("ok")', {'ask': None, 'runs': 3})], state=sql(DAT.replace(']', '; forcedefault=31-12-2025]')))
# the end of a month, or of a fiscal year: June 2030 as likely
case('d2-end', 'id=lrfix&from_date=JUN-30', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "JUN-30" can be two dates.', 'runs': 0})], state=sql(DAT))

# a list that takes its time: the page says that it is at work, and the link's notes wait for the rows
COVERS = "window.__cov = []; setInterval(() => { const o = document.getElementById('loadingOverlay'), p = o && o.querySelector(':scope > p'); if (p && /^(?:Loading options|Executing)/.test(p.textContent) && getComputedStyle(o).display !== 'none' && window.__cov.slice(-1)[0] !== p.textContent) window.__cov.push(p.textContent); }, 20);"
COV = V('window.__cov')
case('l2-wait', 'id=lrfix&pi_name=smith,%20ann&rowlimit=false', [('found', N, None, {'chips': ['Who leads it: Smith, Ann (1234) [link]'], 'runs': 1, 'total': 200}), ('cover', N, COV, ['Loading options...', 'Executing Query, Please Wait...']), ('said', N, NOTE, rx(NOTF))],
     n=200, state=st(LIM, sql(PI)), list=PEOPLE, listMs=2500, slow=300, early=COVERS)
case('l2-wait-list', 'id=lrfix&dept=110201-CHEMISTRY', [('found', N, None, {'chips': ['Department: 110201-Chemistry [link]'], 'runs': 1}), ('cover', N, COV, ['Loading options...', 'Executing Query, Please Wait...'])], state=sql(SEL), list=['110201-Chemistry', '110301-Physics'], listMs=1200, slow=300, early=COVERS)
case('l2-wait-ask', 'id=lrfix&pi_name=Smith,%20Nora', [('asked', N, None, {'askNote': rx('is not in the list'), 'runs': 0}), ('no cover', N, V("[window.__cov, $('#loadingOverlay').is(':visible')]"), [['Loading options...'], False])], state=sql(PI), list=PEOPLE, listMs=600, early=COVERS)
# ...and a download link's page, whose splash is up, makes its file of the rows (62 lines: the heading, 60 rows, the totals)
case('l2-wait-dl', 'id=lrfix&pi_name=smith,%20ann&download=csv', [('file', False, V('LK.file().then(f => f && f.lines)'), 62), ('no cover', False, COV, ['Executing Query, Please Wait...'])], state=sql(PI), list=PEOPLE, listMs=1500, slow=900, early=COVERS)
# one that does not answer in time is no sign-in that ran out: the name runs as it is written
case('l2-late', 'id=lrfix&pi_name=smith,%20ann', [('asis', False, None, {'chips': ['Who leads it: smith, ann [link]'], 'ask': None, 'runs': 1}), ('no sign-in', False, V("document.getElementById('ssoRefreshLightbox') === null"), True)], state=sql(PI), list=PEOPLE, listFails='late', listMs=300)

# what the report itself understands is not asked for: its own default next to a list, a phrase of its own for a fixed list, a part of a name in one of two places
OWNALL = PI.replace(']', '; default=ALL]')
case('l2-own', 'id=lrfix&pi_name=ALL', [('used', False, None, {'chips': ['Who leads it: ALL [link]'], 'ask': None, 'runs': 1}), ('sent', False, SENT, rx('"ALL"'))], state=sql(OWNALL), list=PEOPLE)
case('l2-own-case', 'id=lrfix&pi_name=all', [('as the report has it', N, None, {'chips': ['Who leads it: ALL [link]'], 'addr': '?id=lrfix&pi_name=ALL', 'ask': None, 'runs': 1})], state=sql(OWNALL), list=PEOPLE)
case('l2-own-other', 'id=lrfix&pi_name=NONE', [('asked', N, None, {'askNote': rx('"NONE" is not in the list'), 'runs': 0})], state=sql(OWNALL), list=PEOPLE)
case('l2-own-multi', 'id=lrfix&depts=ANY,110201-Chemistry', [('both', False, None, {'chips': ['Departments: ANY, 110201-Chemistry [link]'], 'ask': None, 'runs': 1})], state=sql(MSE.replace('options=All; ', '').replace(']', '; default=ANY]')), list=['110201-Chemistry', '110301-Physics'])
FY = datetime.date.today().year + (datetime.date.today().month >= 7)
YEARS = '[PROMPT; name=FY; type=select; message=Fiscal year; options=%d,%d; default=this fiscal year]' % (FY - 1, FY)
case('l2-own-phrase', 'id=lrfix&FY=this%20fiscal%20year', [('the year', N, None, {'chips': ['Fiscal year: %d [link]' % FY], 'addr': '?id=lrfix&FY=%d' % FY, 'ask': None, 'runs': 1})], state=sql(YEARS))
case('l2-own-phrase-no', 'id=lrfix&FY=last%20fiscal%20year', [('asked', False, None, {'askNote': rx('is not one of the choices'), 'runs': 0})], state=sql(YEARS))
PART = {'query': 'SELECT * FROM LR_FIXTURE WHERE A = 1 AND (' + PI + " IS NULL OR PI LIKE '%' || " + PI + " || '%')"}
case('l2-like-second', 'id=lrfix&pi_name=smi', [('asis', False, None, {'chips': ['Who leads it: smi [link]'], 'ask': None, 'runs': 1}), ('none', False, V('window.__lookups.length'), 0)], state=PART, list=PEOPLE)

# two picked values are no third one that has both words; one that has a comma of its own is written &#44;
BOTH = ['Chemistry', 'Physics', 'Chemistry, Physics', 'Arts & Sciences']
case('l2-two', 'id=lrfix&depts=Physics,Chemistry', [('two', False, None, {'chips': ['Departments: Physics, Chemistry [link]'], 'ask': None, 'runs': 1}), ('sent', False, V('LK.sent().length'), 2)], state=sql(MSE), list=BOTH)
case('l2-two-space', 'id=lrfix&depts=Chemistry,%20Physics', [('two', False, V('LK.sent().length'), 2)], state=sql(MSE), list=BOTH)
case('l2-two-one', 'id=lrfix&depts=chemistry%26%2344;%20physics', [('one', N, V('LK.sent()'), ['Chemistry, Physics']), ('chip', N, None, {'chips': ['Departments: Chemistry, Physics [link]'], 'ask': None, 'runs': 1})], state=sql(MSE), list=BOTH)
case('l2-two-gone', 'id=lrfix&depts=Physics,Chemistry', [('asked', N, None, {'askNote': rx('"Chemistry" is not in the list'), 'askHas': 'Physics', 'runs': 0})], state=sql(MSE), list=['Physics', 'Chemistry, Physics'])
case('l2-two-fixed', 'id=lrfix&units=Arts,%20Sciences', [('two', False, None, {'chips': ['Units: Arts, Sciences [link]'], 'ask': None, 'runs': 1}), ('sent', False, V('LK.sent().length'), 2)], state=sql("[PROMPT; name=units; type=multi-select; message=Units; options=Arts,Sciences,'Arts, Sciences']"))

# a blank choice by its label: '' to custom code and to the subtitle, as when it is picked
ANYST = '[PROMPT; name=status; type=select; message=Status; options=All:,Open:O]'
BLANK = dict(sql(ANYST), reportSnippet='Code (data(status)) here', reportSubtitle='Now (data(status)) there')
TOLD = V("[LK.text('#reportSnippetOutput'), LK.text('#mainReportSubtitle')]")
case('e2-code', 'id=lrfix&status=All', [('blank', False, TOLD, ['Code () here', 'Now () there'])], state=BLANK)
case('e2-code-none', 'id=lrfix&status=', [('blank', False, TOLD, ['Code () here', 'Now () there'])], state=BLANK)
case('e2-code-open', 'id=lrfix&status=Open', [('its value', False, TOLD, ['Code (O) here', 'Now (O) there'])], state=BLANK)

# ---- cases that the breakages asked for -----------------------------------------------------------------------------------------------------------------------
from cases_two import fol, TITLE
from cases import MIN, MYPIN
# a view grouped by a calculated column of its own: the rows of the list change company once that column is ticked. What is unticked stays so, what was ticked too
CGV, HALFON, GROUPS = view(m='group', g=dict(GR, by='HALF'), cc=[HALF]), V('LK.tickIn("HALF")'), V("LK.wrote('lrfix').then(w => w.filter(x => /^(?:group|pivot)/.test(x)).map(x => x.slice(0, 20)).join(' | '))")
case('s3-calc-grp', 'id=lrfix&view=' + CGV, [('list', N, LIST, L('Pivot', *REST)), ('half', N, HALFON, ['TWICE +', 'HALF +']), ('still unticked', N, V('LK.list(false)'), L('Grouping and pivot') + ['Columns +'] + L(*REST)), ('its pivot', N, GROUPS, '')], state=PS, role='editor')
case('s3-calc-piv', 'id=lrfix&view=' + CGV, [('list', False, 'LK.openSave()', {}), ('ticked', N, V('LK.tick("Pivot").then(() => LK.list(false))'), ['Pivot + from this link'] + L(*REST)), ('half', N, HALFON, ['TWICE +', 'HALF +']),
                                             ('still ticked', N, V('LK.list(false)'), ['Grouping and pivot + from this link', 'Columns +'] + L(*REST)), ('the view\'s', N, GROUPS, rx('groupBy: .HALF.*pivot: none'))], state=PS, role='editor')
# the boxes as they are drawn, before the list of changes is worked out (it may fail, and saving works all the same)
case('s3-calc-drawn', 'id=lrfix&view=' + CV, [('unticked', N, V("(async () => { await LK.openSave(); window.PenumbraCalc.renderSaveList(); return LK.lists(); })()"), ['HALF -', 'remove TWICE -'])], state=OWN, role='editor')
# the editor's own theme and density are no link's, whatever else the view brought
case('s3-own-look', 'id=lrfix&view=' + view(o='V_NAME|desc'), [('list', N, LIST, ['Theme +', 'Density +'] + L('Sort', *REST)), ('wrote', N, wrote(), ['density: "compact"', 'theme: "theme-ember"'])], state=OWN, role='editor',
     ls={'penumbra_pref_theme': {'lrfix': 'theme-ember'}, 'penumbra_pref_density': {'lrfix': 'compact'}})
# the same columns in another order
saves('moved', view(c={'o': ['V_STATUS'] + [c for c in ORD3 if c != 'V_STATUS'], 'v': ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS', 'TWICE'], 'n': 1}), L('Sort', 'Columns', *REST))
# the address: another filter that finds as many rows, a sort inside a grouping
case('u3-same', 'id=lrfix&' + SRCH, [('as many', False, "LK.filter('V_STATUS = //Open// AND V_ID != //none//')", {'shown': 21}), ('gone', N, ADDR, '?id=lrfix')])
case('u3-group-sort', 'id=lrfix&sort=V_NAME%7Cdesc', [('grouped', False, DO("window.Penumbra.groupByColumn('V_STATUS')"), {'view': 'grouped'}), ('sorted', False, DO("document.querySelector('#groupedResultsContainer th[data-colname=V_AMOUNT]').click()"), {}), ('stays', False, ADDR, '?id=lrfix&sort=V_NAME|desc')])
# an infobox's link whose cell was empty: no word about a follow-up question
case('p2-follow-box', 'id=lrfix&ask=DEPT&pi=&via=infobox%20other', [('quiet', False, NONE, [])], state=fol('ask:PI'))
# a link's sort is for the first snapshot it opens, not for the next one
case('p2-snap-two', 'id=lrfix&snap=7&sort=V_NAME%7Cdesc', [('mine', False, 'LK.sortBy("V_ID")', {'sort': ['V_ID']}), ('the next', False, IN(8), True), ('its sort', False, None, {'sort': []})], snaps=SNAPS)
# a blank choice in the address is its label
case('e2-label', 'id=lrfix&status=all', [('label', N, None, {'addr': '?id=lrfix&status=All', 'ask': None, 'runs': 1}), ('f5', N, ('open', None, 'id=lrfix&status=All'), {'addr': '?id=lrfix&status=All', 'runs': 1})], state=sql(ANYST))
case('e2-code-many', 'id=lrfix&status=all', [('blank', False, TOLD, ['Code () here', 'Now () there'])], state=dict(BLANK, **sql(ANYST.replace('type=select', 'type=multi-select'))))
# 200 rows of the live report, then a snapshot: the limit did not touch that one
case('m3-none-then', 'id=lrfix', [('in', False, IN(7), True), ('as before', False, 'LK.filter("V_STATUS = //No such//")', {'noMatch': ALL})], n=200, state=LIM, snaps=SNAPS)
# a hidden question is not asked: the report's own answer is worked out all the same
case('date-min-hid', 'id=lrfix&from_date=soon', [('own', False, None, {'ask': None, 'runs': 1}), ('sent', False, SENT, rx('01-JUL-19')), ('said', False, NOTE, rx("The report's own answer was used"))], state=sql(MIN.replace('type=date;', 'type=date; hidden;')), range={'min': '2019-07-01', 'max': '2026-06-30'})
# a link's filter, cleared: a run does not bring the reader's own pinned one
case('flt-clear-pin', 'id=lrfix&search=V_STATUS%20%3D%20//Closed//', [('cleared', False, 'LK.filter("")', {'shown': 60, 'search': ''}), ('run', False, 'LK.run()', {'runs': 2, 'shown': 60, 'search': ''})], ls=MYPIN)
# once the report is drawn, a run leaves what the reader did
case('l3-first-sort', 'id=lrfix', [('theirs', False, "LK.sortBy('V_NAME')", {'sort': ['V_NAME']}), ('again', False, 'LK.run()', {'sort': ['V_NAME']})], state=OWN)
# the comparison of a link is closed and the report asks first: the tab has the report's title again
case('c2-ab-ask-title', 'id=lrfix&snapab=7,8', [('named', False, TITLE, rx('^Comparison: ')), ('asked', N, END, {'ask': rx('Pick a college'), 'runs': 0}), ('title', N, TITLE, no(rx('Comparison')))], snaps=SNAPS, quiet=True, state=sql(COL))

# ...also when a run in between found no rows
case('a3-hide-empty', ASOF, [('hidden', False, DO(HIDEIT), {}), ('none', False, 'LK.run()', {'total': 0}), ('rows', False, 'LK.run()', {'total': 60}), ('still hidden', False, COLS, '# V_DATE V_AMOUNT V_ID')], role='editor', state=LIVEST, old=OLDST, answer=[None, {'data': []}, None])

# ---- a Save before the report's first table changes nothing: every setting of this report is another than the app's own ------------------------------------------
FST = dict(OWN, rowExpandDefault=False, rowsPerPage='50', noLimit=True, theme='theme-ember', density='compact', frozenCols=2, summaryBadges=False, columnFormats={'V_AMOUNT': 'number:1'}, customSortOrders={'V_STATUS': ['Open', 'Closed']})
BOTH = V("(async () => { var l = await LK.list(); return [l.join(', '), (await LK.wrote('lrfix')).join(' | ')]; })()")
MYW = V("JSON.stringify((JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}').lrfix || {}).widths || null)")
case('l3-same-first', 'id=lrfix', [('nothing', False, BOTH, ['', ''])], state=FST, role='editor')
case('l3-same-many', 'id=lrfix', [('nothing', N, BOTH, ['', ''])], state=FST, role='editor', **then(TOOMANY))
case('l3-same-empty', 'id=lrfix', [('nothing', N, BOTH, ['', ''])], state=FST, role='editor', **then({'data': []}))
case('l3-same-run', 'id=lrfix', [('nothing', N, V('window.__st'), ['', ''])], state=FST, role='editor', slow=[7000], early=BEGUN + "var l = await LK.list(); window.__st = [l.join(', '), (await LK.wrote('lrfix')).join(' | ')];")
case('l3-same-piv', 'id=lrfix', [('nothing', N, BOTH, ['', ''])], state=dict(FST, sortCriteria=[], **PIV), role='editor', **then(TOOMANY))
# the row height that the link brought is still the link's
case('l3-same-link', 'id=lrfix&rowheight=true', [('from the link', N, V('LK.list()'), ['Consistent row height - from this link'])], state=FST, role='editor', **then(TOOMANY))
# the editor's own widths are not the report's, and stay theirs
case('l3-same-mine', 'id=lrfix', [('saved', False, V("LK.openSave().then(() => LK.save('lrfix')).then(s => JSON.stringify(s.columnWidths))"), '{"V_NAME":200}'), ('still mine', N, MYW, '{"V_NAME":321}'), ('then rows', False, 'LK.run()', {'total': 60}), ('listed', N, V('LK.list()'), ['Column widths + your view'])],
     state=FST, role='editor', ls={'penumbra_column_prefs': {'lrfix': {'widths': {'V_NAME': 321}}}}, **then(TOOMANY))

# ---- the breakages of 8 December, second lot ---------------------------------------------------------------------------------------------------------------------
# a switch or a button of the report that sets an answer, on a page whose link gave one: it is changed like any other, and leaves the address (the help said "stays
# locked"). The button gave its answer in small letters, the help's own example too: no such choice
KINDQ = {'query': "SELECT * FROM LR_FIXTURE WHERE KIND = [PROMPT;type=select;name=kind;message=Kind;options=Awards,Proposals,Others;forcedefault=Awards]",
         'reportSnippet': "<div id=\"sw\">layout_switch('Awards|prompt|kind|Awards', 'Proposals|prompt|kind|Proposals')</div><p id=\"st\">action(trigger, 'Show proposals', 'prompt|kind|Proposals')</p>"}
SWON = V("[...document.querySelectorAll('#sw [role=radio]')].filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.textContent.trim()).join()")
PRESSED = lambda sel: "(async () => { var n = window.__queries.length; LK.click('%s'); await LK.until(() => window.__queries.length > n, 8000); await LK.sleep(800); })()" % sel
STEP = PRESSED('#st [data-trigger], #st button, #st a')
case('u3-switch', 'id=lrfix&kind=Others', [('given', False, None, {'chips': ['Kind: Others [link]'], 'runs': 1}), ('pressed', False, PRESSED('#sw [data-ls-index="1"]'), {'chips': ['Kind: Proposals'], 'runs': 2, 'addr': '?id=lrfix', 'ask': None}),
                                           ('its place', False, SWON, 'Proposals'), ('sent', False, SENT, rx('Proposals'))], state=KINDQ)
case('u3-step', 'id=lrfix&kind=Others', [('pressed', N, STEP, {'chips': ['Kind: Proposals'], 'runs': 2, 'addr': '?id=lrfix', 'ask': None}), ('its place', N, SWON, 'Proposals'),
                                         ('again', N, 'LK.run()', {'chips': ['Kind: Proposals'], 'addr': '?id=lrfix'})], state=KINDQ)
case('u3-step-plain', 'id=lrfix&kind=Others', [('pressed', N, STEP, {'chips': ['Kind: Proposals'], 'runs': 2, 'addr': '?id=lrfix'}), ('sent', N, SENT, rx('Proposals'))], state=dict(KINDQ, query=KINDQ['query'].replace('forcedefault=', 'default=')))
# the same button in the subtitle, which another part of the app draws (info boxes too)
case('u3-step-sub', 'id=lrfix&kind=Others', [('pressed', N, PRESSED('#mainReportSubtitle a.snippet-action'), {'chips': ['Kind: Proposals'], 'runs': 2, 'addr': '?id=lrfix'})], state=dict(KINDQ, reportSnippet='', reportSubtitle="action(trigger, 'Show proposals', 'prompt|kind|Proposals')"))
# ...and a button that writes the question's name in another case, which worked because of the small letters
case('u3-step-name', 'id=lrfix', [('pressed', N, STEP, {'chips': ['Kind: Proposals'], 'runs': 2})], state=dict(KINDQ, reportSnippet=KINDQ['reportSnippet'].replace("'prompt|kind|Proposals')</p>", "'prompt|KIND|Proposals')</p>")))
# a list from the database that comes late, and an answer that is not in it: the question opens, without the cover on top
case('l2-wait-ask-list', 'id=lrfix&dept=Nowhere', [('asked', N, None, {'askNote': rx('is not in the list'), 'runs': 0}), ('no cover', N, V("[window.__cov, $('#loadingOverlay').is(':visible')]"), [['Loading options...'], False])],
     state=sql(SEL), list=['110201-Chemistry', '110301-Physics'], listMs=600, early=COVERS)
# ...and one that is in it, before a question that the link does not answer
case('l2-wait-next', 'id=lrfix&dept=110201-CHEMISTRY', [('asked', False, None, {'ask': rx('Other'), 'runs': 0}), ('no cover', False, V("$('#loadingOverlay').is(':visible')"), False)],
     state={'query': "SELECT * FROM LR_FIXTURE WHERE A = " + SEL + " AND B = [PROMPT; name=other; type=text; message=Other]"}, list=['110201-Chemistry', '110301-Physics'], listMs=600, early=COVERS)
# the reader goes on from the report's layout, and a later run leaves theirs
case('l3-first-hide', 'id=lrfix', [('hidden', False, DO(HIDEIT), {}), ('a run', False, 'LK.run()', {'runs': 2}), ('still hidden', False, V(COLS[1] + ".split(' ').indexOf('V_NAME')"), -1)], state=OWN)
case('l3-first-own', 'id=lrfix&sort=V_ID%7Cdesc', [('theirs', False, "LK.sortBy('V_NAME')", {'sort': ['V_NAME']}), ('a run', False, 'LK.run()', {'sort': ['V_NAME'], 'runs': 2})], state=OWN)
# a kept grouping that can no longer be laid (its column is gone): a save of the plain report's page takes it away, as ever
case('s3-kept-gone', 'id=lrfix', [('flat', False, None, {'view': 'flat'}), ('saved', False, SAVEIT, {}), ('gone', False, LAYNOW, '')], role='editor', state=OWN, ls={'penumbra_column_prefs': {'lrfix': {'lay': {'m': 'group', 'g': {'by': 'NO_SUCH'}}}}})
# the view's grouping, and a sort the editor made on it: theirs is ticked
case('s3-grp-sorted', 'id=lrfix&view=' + view(m='group', g=GR), [('sorted', False, DO("document.querySelector('#groupedResultsContainer th[data-colname=V_AMOUNT]').click()"), {}), ('list', N, LIST, ['Sort +'] + L('Grouping', *REST))], state=OWN, role='editor')
# two snapshots compared: nothing runs there, and the address follows all the same
case('u3-ab', 'id=lrfix&snapab=7,8&' + SRCH, [('as the link has it', False, V('LK.sleep(1500).then(() => %s)' % ADDR[1]), '?id=lrfix&snapab=7,8&search=V_STATUS = //Open//'), ('other', False, "LK.filter('V_AMOUNT > 100')", {}),
                                               ('gone', N, ADDR, '?id=lrfix&snapab=7,8')], snaps=SNAPS)
# the same filter in other words, on a grouping and on a pivot
case('u3-same-grp', 'id=lrfix&' + SRCH, [('as many', False, "LK.filter('V_STATUS = //Open// AND V_ID != //none//')", {'view': 'grouped'}), ('gone', N, ADDR, '?id=lrfix')], state=GS)
case('u3-same-piv', 'id=lrfix&' + SRCH, [('as many', False, "LK.filter('V_STATUS = //Open// AND V_ID != //none//')", {'view': 'pivot'}), ('gone', N, ADDR, '?id=lrfix')], state=PS)

# (linkfix3) round one's save-kept, where the save changes the layout as well: then the kept view is written, and the link's sort stays out of
# it (a save that leaves the report's own layout as it was writes none since linkfix3 #6, so save-kept no longer reaches that line)
KEPTLAY = '(() => { const p = JSON.parse(localStorage.getItem("penumbra_column_prefs") || "{}"), e = p.lrfix || {}; return e.lay ? (e.lay.sc || []).map(c => c.colIdentifier + " " + c.direction) : "none"; })()'
case('save-kept-grp', 'id=lrfix&sort=V_AMOUNT|desc', [('grouped', False, DO("window.Penumbra.groupByColumn('V_STATUS')"), {}),
                                                      ('save', False, V('(async () => { %s await LK.save(); await LK.sleep(1200); return %s; })()' % (DONE, KEPTLAY)), 'none')], role='editor')
