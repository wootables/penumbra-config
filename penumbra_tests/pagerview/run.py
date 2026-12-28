# =============================================================================
# pagerview - rows per page for people who can only view a report, 2026-12-06
#   py -3 run.py [--stage DIR] [--control | --control1] [--mutants | --mutant NAME] [--scn S,S] [--show]
# (A) View Options > Pagination Controls off promises every row: a viewer's own kept pick put 10 of 60 rows on screen,
#     with no pager to reach the rest.
# (B) The big-report guard (_pnbRowsCapCheck, rowsguard: Rows = All on a big result opens at 200 with a notice and Load all
#     anyway) asked the View Options' box, which a viewer's page does not have: it never ran for them.
# (C) 2026-12-07, capkeep: the cap's record went at the next build of the table, so an editor's save after it wrote 200 over the report's
#     All. (D) ...and a snapshot link's Compare to Live Data stayed with View Options > Snapshots off.
# Headless Edge over CDP on the viewlink harness (the REAL main.js, unhooked) with the pager, the pivot's buttons and the
# Pagination Controls box lifted from index.php. Two kinds of viewer: 'reader' (cannot edit the report) and 'noadm' (an
# editor's preview, &noadm=1). They differed in timing: only the preview got applyUserViewRestrictions before the rows were built
# (until marksweep, 2026-12-07: both do now).
# Stages into %TEMP%\pnb_pgv_*; writes nothing to the webroot. --stage DIR: the files under test (js\main.js ...), the rest
# from live. --control = the files BEFORE the fix: every NEW check must be red there and every other one green. Both fixes are live, so
# give it the old files with --stage (git show into a folder): --control = before capkeep (new = 2): js/main.js and css/main.css of
# 929c785. --control1 = before pagerview (new = True; sections A, B and Quick actions alone): js/main.js, js/penumbra_palette.js and
# js/penumbra_groupcap.js of d082fe6. --show prints every page's whole state.
# =============================================================================
import base64, json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request, zlib
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mk_harness

APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage')
one_mutant = opt('--mutant')
all_mutants = flag('--mutants')
control = 2 if flag('--control') else 1 if flag('--control1') else 0
show = flag('--show')
scn_only = opt('--scn')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
def read_t(rel): return open(pick(rel), 'rb').read().decode('utf-8', 'surrogateescape')
MAIN, PAL, GCAP = os.path.join('js', 'main.js'), os.path.join('js', 'penumbra_palette.js'), os.path.join('js', 'penumbra_groupcap.js')
CSS = os.path.join('css', 'main.css')

def tok(obj): return base64.urlsafe_b64encode(zlib.compress(json.dumps(obj).encode('utf-8'), 9)).decode().rstrip('=')

# ---- the pages -------------------------------------------------------------------------------------------------------
N, BIG = 60, 4200     # 4,200 rows x (6 shown columns + #) = 29,400 cells: past the guard's 25,000
OFF = {'viewOptions': {'hidePagination': True}}
ALL = {'rowsPerPage': 'all'}
GROUP = {'groupBy': 'H_GROUP', 'groupStartDepth': 3}
PIVOT = {'pivot': {'v': 2, 'rows': ['H_GROUP', 'H_GROUP2'], 'cols': ['V_STATUS'], 'vals': 'H_AMT', 'agg': ['sum'], 'aggLabels': ['Amt'], 'aggColOverrides': ['H_AMT'],
    'aggFilters': None, 'aggFormulas': None, 'rowLayout': 'nested', 'colLayout': 'nested', 'sortOrder': 'asc', 'colSortOrder': 'asc', 'stickyColCount': 2,
    'totalColAggs': None, 'totalRowAggs': None, 'totalRowAggLabels': None, 'totalRowAggBaseIdx': None, 'rankN': None, 'rankDir': None, 'rankAgg': None,
    'rankOther': True, 'rankScope': None, 'noBreakdown': False, 'startExpanded': True, 'hideEmpty': False}}
def kept(v, **more): return dict({'penumbra_report_preferences': {'lrfix': v}}, **more)
def st(*parts):
    out = {}
    for p in parts: out.update(p)
    return out
def every(n, **k):      # Pagination Controls off: every row, filled, and no pager
    return dict({'total': n, 'shown': n, 'empty': 0, 'sel': 'all', 'pager': 'hidden', 'notice': 0, 'loadAll': 0, 'view': 'flat', 'hiddenTable': False}, **k)
def paged(n, shown, sel, **k):   # a pager on the page
    return dict({'total': n, 'shown': shown, 'empty': 0, 'sel': sel, 'pager': 'visible', 'notice': 0, 'loadAll': 0, 'view': 'flat', 'hiddenTable': False}, **k)
CAP = paged(BIG, 200, '200', notice=1, loadAll=1, info='Page 1 of 21')
SHUT = 'Paging is closed to you on this report: every row shows'

CASES, ORDER = {}, []
# A case: the page's setup, then its steps. A step = (check, new, what to do, what must then be true).
#   new  True: red on the app before pagerview (--control1); 2: red before capkeep (--control); False: the same before and after
#   do   None (read the page as it opened) | JavaScript | ('value', js) compares what js gives | ('open', cfg, query string)
#        a second page in the same tab, with what this browser kept | ('reload', js, js2) js reloads the page, js2 is compared
def case(name, role, steps, n=N, state=None, ls=None, qs='', body=''):
    CASES[name] = {'cfg': {'role': role, 'n': n, 'state': state or {}, 'ls': ls or {}, 'body': body}, 'qs': qs, 'steps': steps}
    ORDER.append(name)

# ---- A. Pagination Controls off: a viewer gets every row, whatever they had kept ----------------------------------------
SAVED25 = {'rowsPerPage': '25'}
for who in ('reader', 'noadm'):
    case('hid-kept-' + who, who, [('every', True, None, every(N, kept='10')),
                                  ('neverUsed', True, ('value', 'window.__pvPicked.indexOf("10") < 0'), True)], state=st(SAVED25, OFF), ls=kept('10'))
case('hid-keptnone', 'reader', [('every', True, None, every(N, kept='none'))], state=st(SAVED25, OFF), ls=kept('none'))
case('hid-nokept', 'reader', [('every', False, None, every(N, kept=None)),
                              # the Rows list moved by a script (a snippet, an old bookmarklet): no pager to page with, and nothing kept
                              ('moved', True, 'PVT.rows("25")', every(N, kept=None))], state=st(SAVED25, OFF))
case('hid-moved-kept', 'noadm', [('moved', True, 'PVT.rows("25")', every(N, kept='10'))], state=st(SAVED25, OFF), ls=kept('10'))
# (2026-12-08, linkfix3 #9) a link's own rows per page count there too, and the pager shows for that visit: until then they did nothing and said nothing
case('hid-urlrows', 'reader', [('counts', False, None, paged(N, 10, '10', info='Page 1 of 6', kept=None)),
                               ('plain', False, ('open', {'role': 'reader', 'n': N, 'state': st(SAVED25, OFF)}, ''), every(N, kept=None))], state=st(SAVED25, OFF), qs='&rows=10')
case('hid-link', 'reader', [('counts', False, None, paged(N, 25, '25', info='Page 2 of 3', kept=None))], state=st(SAVED25, OFF), qs='&view=' + tok({'v': 1, 'm': 'flat', 'o': 'none', 'r': '25', 'pg': 2}))
# not erased: the author shows the pager again and the pick counts again
case('hid-back', 'reader', [('closed', True, None, every(N, kept='10')),
                            ('open', False, ('open', {'role': 'reader', 'n': N, 'state': SAVED25}, ''), paged(N, 10, '10', info='Page 1 of 6', kept='10'))], state=st(SAVED25, OFF), ls=kept('10'))
case('hid-rerun', 'reader', [('again', True, 'PVT.run()', every(N, kept='10'))], state=st(SAVED25, OFF), ls=kept('10'))
case('hid-pivot', 'reader', [('pivot', False, None, {'view': 'pivot', 'kept': '10', 'notice': 0}),
                             ('left', True, 'PVT.click("#exitPivotModeBtn")', every(N, kept='10'))], state=st(SAVED25, OFF, PIVOT), ls=kept('10'))
case('hid-group', 'reader', [('noPerGroup', True, None, {'view': 'grouped', 'perGroup': 'hidden', 'kept': '10'}),
                             ('left', True, 'PVT.click("#removeGroupingLink")', every(N, kept='10'))], state=st(SAVED25, OFF, GROUP), ls=kept('10'))
# a group of 300 rows: whole, not its first 100 (Rows, as js/penumbra_groupcap.js reads it: never under 100 a group)
case('hid-biggroup', 'reader', [('whole', True, None, {'view': 'grouped', 'bars': 0, 'kept': '10'})], n=1500, state=st(SAVED25, OFF, GROUP), ls=kept('10'))
case('hid-biggroup-nokept', 'reader', [('whole', False, None, {'view': 'grouped', 'bars': 0, 'kept': None})], n=1500, state=st(SAVED25, OFF, GROUP))
case('free-biggroup', 'reader', [('capped', False, None, {'view': 'grouped', 'bars': 6})], n=1500, state=st(SAVED25, GROUP), ls=kept('10'))
case('free-group', 'reader', [('perGroup', False, None, {'view': 'grouped', 'perGroup': 'shown'})], state=st(SAVED25, GROUP))
for who in ('reader', 'noadm'):   # a snapshot link runs no query, so nothing after the build sees to it
    case('hid-snap-' + who, who, [('every', True, None, every(N, kept='10'))], state=st(SAVED25, OFF), ls=kept('10'), qs='&snap=7')
case('free-snap', 'reader', [('paged', False, None, paged(N, 25, '25', info='Page 1 of 3'))], state=SAVED25, qs='&snap=7')
# a view link's Keep as my view and the my view chip's Reset leave the pick alone while it is not in use
case('hid-keepview', 'reader', [('untouched', True, '(window.__pnbVlNav = function (u) { window.__nav = u; }, PVT.click(".pnb-vl-keep"))', {'kept': '10'}),
                                ('didKeep', False, ('value', 'typeof window.__nav === "string" && localStorage.getItem("penumbra_pref_rowExpand") !== null'), True)],
     state=st(SAVED25, OFF), ls=kept('10'), qs='&view=' + tok({'v': 1, 'm': 'flat', 'o': 'V_AMOUNT|desc', 'r': '25'}))
case('free-keepview', 'reader', [('kept', False, '(window.__pnbVlNav = function (u) { window.__nav = u; }, PVT.click(".pnb-vl-keep"))', {'kept': '25'})],
     state=st({'rowsPerPage': '50'}), ls=kept('10'), qs='&view=' + tok({'v': 1, 'm': 'flat', 'o': 'V_AMOUNT|desc', 'r': '25'}))
LEFT = '(function () { var a = JSON.parse(sessionStorage.getItem("pvAtLeave")); return { rows: (JSON.parse(a.rows || "{}") || {}).lrfix || null, height: (JSON.parse(a.height || "{}") || {}).lrfix === undefined ? null : "kept" }; })()'
TALL = {'penumbra_pref_rowExpand': {'lrfix': True}}
case('hid-reset', 'reader', [('untouched', True, ('reload', 'PVT.click("#sbCustomColsReset")', LEFT), {'rows': '10', 'height': None})], state=st(SAVED25, OFF), ls=kept('10', **TALL))
case('free-reset', 'reader', [('cleared', False, ('reload', 'PVT.click("#sbCustomColsReset")', LEFT), {'rows': None, 'height': None})], state=SAVED25, ls=kept('10', **TALL))
# the guard stays out: there is no pager to reach the rest with
for who in ('reader', 'noadm'):
    case('hid-big-' + who, who, [('every', False, None, every(BIG, kept=None))], n=BIG, state=st(ALL, OFF))
case('hid-big-kept', 'reader', [('every', True, None, every(BIG, kept='10'))], n=BIG, state=st(ALL, OFF), ls=kept('10'))
case('hid-big-pivot', 'reader', [('left', False, 'PVT.click("#exitPivotModeBtn")', every(BIG, kept=None))], n=BIG, state=st(ALL, OFF, PIVOT))
# an editor keeps the pager, so their own pick keeps counting (with the box off: hidden from viewers only)
case('hid-editor', 'editor', [('paged', False, None, paged(N, 10, '10', info='Page 1 of 6', kept='10', marked=True))], state=st(SAVED25, OFF), ls=kept('10'))

# ---- B. the big-report guard reaches a viewer ----------------------------------------------------------------------------
for who in ('reader', 'noadm'):
    case('big-' + who, who, [('capped', True, None, dict(CAP, kept=None))], n=BIG, state=ALL)
case('big-editor', 'editor', [('capped', False, None, dict(CAP, kept=None))], n=BIG, state=ALL)
case('big-loadall', 'reader', [('every', True, 'PVT.click(".pnb-rows-showall")', paged(BIG, BIG, 'all', kept='all')),
                               ('nextVisit', True, ('open', {'role': 'reader', 'n': BIG, 'state': ALL}, ''), paged(BIG, BIG, 'all', kept='all'))], n=BIG, state=ALL)
# what a viewer chose themselves still wins
case('big-kept-all', 'reader', [('every', False, None, paged(BIG, BIG, 'all', kept='all'))], n=BIG, state=ALL, ls=kept('all'))
case('big-kept-100', 'reader', [('own', False, None, paged(BIG, 100, '100', kept='100', info='Page 1 of 42'))], n=BIG, state=ALL, ls=kept('100'))
case('big-url-500', 'reader', [('own', False, None, paged(BIG, 500, '500', kept=None))], n=BIG, state=ALL, qs='&rows=500')
case('big-link-500', 'reader', [('own', False, None, paged(BIG, 500, '500', kept=None))], n=BIG, state=ALL, qs='&view=' + tok({'v': 1, 'm': 'flat', 'o': 'none', 'r': '500'}))
LINKALL = '&view=' + tok({'v': 1, 'm': 'flat', 'o': 'none', 'r': 'all'})
for who in ('reader', 'noadm'):
    case('big-url-all-' + who, who, [('every', False, None, paged(BIG, BIG, 'all', kept=None))], n=BIG, state=ALL, qs='&rows=all')
    case('big-link-all-' + who, who, [('every', False, None, paged(BIG, BIG, 'all', kept=None))], n=BIG, state=ALL, qs=LINKALL)
case('big-url-all-editor', 'editor', [('capped', False, None, CAP)], n=BIG, state=ALL, qs='&rows=all')
case('big-link-all-editor', 'editor', [('capped', False, None, CAP)], n=BIG, state=ALL, qs=LINKALL)
case('small-all', 'reader', [('every', False, None, paged(N, N, 'all', kept=None))], state=ALL)
# a pivot or a grouping opens uncapped and without a word; leaving one gives a viewer the editor's 200 rows
for who in ('reader', 'editor'):
    case('big-pivot-' + who, who, [('quiet', False, None, {'view': 'pivot', 'notice': 0}),
                                   ('left', who == 'reader', 'PVT.click("#exitPivotModeBtn")', CAP)], n=BIG, state=st(ALL, PIVOT))
    case('big-group-' + who, who, [('quiet', False, None, {'view': 'grouped', 'notice': 0}),
                                   ('left', who == 'reader', 'PVT.click("#removeGroupingLink")', CAP)], n=BIG, state=st(ALL, GROUP))
# a dashboard's tiles: a header tile shows no table, so no notice about its rows
case('tile-header', 'reader', [('quiet', True, None, {'total': BIG, 'shown': 200, 'sel': '200', 'notice': 0, 'loadAll': 0})], n=BIG, state=ALL, body='embed-view embed-only-header')
case('tile-header-editor', 'editor', [('asBefore', False, None, {'total': BIG, 'shown': 200, 'sel': '200', 'notice': 1, 'loadAll': 1})], n=BIG, state=ALL, body='embed-view embed-only-header')
case('tile-table', 'reader', [('capped', True, None, {'total': BIG, 'shown': 200, 'sel': '200', 'notice': 1, 'loadAll': 1})], n=BIG, state=ALL, body='embed-view embed-only-table')
# an editor's box, also where the popped-out console holds it
case('box-off', 'editor', [('every', False, None, paged(BIG, BIG, 'all', marked=True))], n=BIG, state=st(ALL, OFF))
case('box-popped', 'editor', [('popped', False, ('value', 'PVT.popOut()'), True),
                              ('every', False, 'PVT.run()', paged(BIG, BIG, 'all'))], n=BIG, state=st(ALL, OFF))

# ---- C. Rows = All outlives the cap: what an editor saves after a later run (2026-12-07, capkeep) -------------------------------
# The cap's record (the 200 on screen stands for All) went at the next build, so a save after it wrote 200 over the report's All.
QUIET = dict(CAP, notice=0, loadAll=0)      # the same 200 rows, no second notice
SAVE = ('value', 'PVT.save()')
PREF = 'localStorage.setItem("penumbra_report_preferences", JSON.stringify({ lrfix: "%s" }))'
case('keep-first', 'editor', [('save', False, SAVE, 'all')], n=BIG, state=ALL)      # (as before: without another run)
case('keep-run', 'editor', [('same', False, 'PVT.again()', dict(QUIET, kept=None)),
                            ('chip', 2, ('value', 'PVT.unsaved()'), []),      # Run alone lit "Unsaved changes": Rows per page
                            ('save', 2, SAVE, 'all'),
                            ('thirdRun', False, 'PVT.again()', dict(QUIET, kept=None)),
                            ('saveAgain', 2, SAVE, 'all')], n=BIG, state=ALL)
case('keep-copy', 'editor', [('run', False, 'PVT.again()', QUIET), ('save', 2, ('value', 'PVT.save("lrfix-copy")'), 'all')], n=BIG, state=ALL)
# a replay of the last answer is a build too, and stays on its page
case('keep-calc', 'editor', [('page', False, 'PVT.page(3)', {'info': 'Page 3 of 21', 'sel': '200'}),
                             ('same', False, 'PVT.calc()', dict(QUIET, info='Page 3 of 21')), ('save', 2, SAVE, 'all')], n=BIG, state=ALL)
# a run without rows, then one with
case('keep-empty', 'editor', [('run', False, '(async () => { var r = window.__queryResponse; window.__queryResponse = { data: r.data.slice(0, 3) }; await PVT.again(); window.__queryResponse = r; return PVT.again(); })()', QUIET),
                              ('save', 2, SAVE, 'all')], n=BIG, state=ALL)
# left a pivot or a grouping (the cap comes then), and one put on over the cap
case('keep-pivot', 'editor', [('left', False, 'PVT.click("#exitPivotModeBtn")', CAP), ('run', False, 'PVT.again()', QUIET), ('save', 2, SAVE, 'all')], n=BIG, state=st(ALL, PIVOT))
case('keep-group', 'editor', [('grouped', False, 'PVT.group("H_GROUP")', {'view': 'grouped', 'sel': '200'}),
                              ('run', False, 'PVT.again()', {'view': 'grouped', 'sel': '200', 'notice': 0}),
                              ('save', 2, SAVE, 'all'),
                              ('left', False, 'PVT.click("#removeGroupingLink")', QUIET)], n=BIG, state=ALL)
# the person's own pick is theirs, run again or not
case('keep-pick', 'editor', [('picked', False, 'PVT.rows("100")', {'sel': '100', 'shown': 100}), ('run', False, 'PVT.again()', {'sel': '100', 'shown': 100}), ('save', False, SAVE, '100')], n=BIG, state=ALL)
case('keep-use200', 'editor', [('picked', False, '(function () { var b = document.createElement("button"); b.className = "pnb-rows-savefix"; b.setAttribute("data-fix", "rows"); document.body.appendChild(b); b.click(); b.remove(); })()', {'sel': '200', 'kept': '200'}),
                               ('run', False, 'PVT.again()', dict(QUIET, kept='200')), ('save', False, SAVE, '200')], n=BIG, state=ALL)
case('keep-loadall', 'editor', [('every', False, 'PVT.click(".pnb-rows-showall")', paged(BIG, BIG, 'all', kept='all')), ('run', False, 'PVT.again()', paged(BIG, BIG, 'all', kept='all')), ('save', False, SAVE, 'all')], n=BIG, state=ALL)
for pick_, shown_ in (('200', 200), ('100', 100)):      # picked in another tab of this browser since
    case('keep-tab' + pick_, 'editor', [('run', False, '(%s, PVT.again())' % (PREF % pick_), {'sel': pick_, 'shown': shown_, 'notice': 0}), ('save', False, SAVE, pick_)], n=BIG, state=ALL)
# a table opened from the console (or an import) has its own 200
case('keep-explore', 'editor', [('table', False, 'PVT.explore()', dict(QUIET, kept=None)), ('save', False, ('value', 'PVT.save("zz-table")'), '200'),], n=BIG, state=ALL)
# ...All picked over the cap there counts for the page, after a second capped run too
case('keep-waive', 'editor', [('every', False, '(async () => { await PVT.explore(); PVT.rows("all"); return PVT.settled(); })()', paged(BIG, BIG, 'all')),
                              ('capped', False, 'PVT.again()', CAP), ('run', False, 'PVT.again()', QUIET),
                              ('stays', 2, '(async () => { PVT.rows("all"); await PVT.settled(); return PVT.again(); })()', paged(BIG, BIG, 'all'))], n=BIG, state=ALL)
# someone who only views it: the same 200 rows, run again or not
for who in ('reader', 'noadm'):
    case('keep-' + who, who, [('same', False, 'PVT.again()', dict(QUIET, kept=None))], n=BIG, state=ALL)
# a view link's Keep as my view under the cap: no pick of one's own (it kept All, and every later visit loaded every row)
KEEPVIEW = '(window.__pnbVlNav = function (u) { window.__nav = u; }, PVT.click(".pnb-vl-keep"))'
NOROWS = '&view=' + tok({'v': 1, 'm': 'flat', 'o': 'V_AMOUNT|desc'})
for who in ('reader', 'editor'):
    case('keep-link-' + who, who, [('capped', False, None, {'sel': '200', 'shown': 200}), ('keep', 2, KEEPVIEW, {'kept': None}),
                                   ('didKeep', False, ('value', 'typeof window.__nav === "string"'), True)], n=BIG, state=ALL, qs=NOROWS)
case('keep-link-again', 'reader', [('run', False, 'PVT.again()', {'sel': '200', 'shown': 200}), ('keep', 2, KEEPVIEW.replace('PVT.click(".pnb-vl-keep")', 'PVT.keepSp()'), {'kept': None}),
                                   ('didKeep', False, ('value', 'typeof window.__nav === "string"'), True)], n=BIG, state=ALL, qs=NOROWS)
case('keep-link-all', 'editor', [('keep', False, KEEPVIEW, {'kept': 'all'})], n=BIG, state=ALL, qs=LINKALL)      # the link's own All
case('keep-link-pick', 'reader', [('keep', False, '(PVT.rows("100"), %s)' % KEEPVIEW, {'kept': '100'})], n=BIG, state=ALL, qs=NOROWS)

# ---- D. a snapshot link's header: Snapshots off ("Allow comparing current data to a past snapshot") takes Compare to Live Data ---------
SNAPOFF = {'viewOptions': {'hideSnapshots': True}}
HEAD = ('value', 'PVT.snapHead()')
for who in ('reader', 'noadm'):
    case('snaphead-off-' + who, who, [('head', 2, HEAD, {'compare': 'hidden', 'live': 'shown', 'note': False})], state=st(SAVED25, SNAPOFF), qs='&snap=7')
case('snaphead-off-editor', 'editor', [('head', 2, HEAD, {'compare': 'marked', 'live': 'shown', 'note': True, 'ring': True})], state=st(SAVED25, SNAPOFF), qs='&snap=7')
for who in ('reader', 'editor'):
    case('snaphead-on-' + who, who, [('head', False, HEAD, {'compare': 'shown', 'live': 'shown', 'note': False, 'ring': False})], state=SAVED25, qs='&snap=7')
# ...and an editor who turns the option off and on again with the header on screen
case('snaphead-toggle-editor', 'editor', [('off', 2, ('value', 'PVT.box("viewOptionSnapshots", false)'), {'compare': 'marked', 'live': 'shown', 'note': True, 'ring': True}),
                                          ('on', False, ('value', 'PVT.box("viewOptionSnapshots", true)'), {'compare': 'shown', 'live': 'shown', 'note': False, 'ring': False})], state=SAVED25, qs='&snap=7')

# ---- Quick actions -------------------------------------------------------------------------------------------------------
QROWS = [('next', 'next page', 'nextpage'), ('prev', 'previous page', 'prevpage'), ('first', 'first page', 'firstpage'), ('last', 'last page', 'lastpage'),
         ('rows', 'rows per page 50', 'combo:rows:50'), ('typed', 'page 2', '~Go to page 2')]
def q(words, want): return ('value', 'PVT.quickRow(%s, %s)' % (json.dumps(words), json.dumps(want)))
case('qa-reader-hid', 'reader', [(k, True, q(w, i), {'off': True, 'why': SHUT, 'marked': False}) for k, w, i in QROWS] +
     [('row', False, q('row 5', '~Go to row 5'), {'off': False, 'marked': False})], state=st(SAVED25, OFF))
case('qa-reader', 'reader', [(k, False, q(w, i), {'off': k in ('prev', 'first'), 'marked': False}) for k, w, i in QROWS], state=SAVED25)
case('qa-editor-hid', 'editor', [(k, True, q(w, i), {'off': k in ('prev', 'first'), 'marked': True}) for k, w, i in QROWS] +
     [('row', False, q('row 5', '~Go to row 5'), {'off': False, 'marked': False})], state=st(SAVED25, OFF))
case('qa-editor', 'editor', [(k, False, q(w, i), {'off': k in ('prev', 'first'), 'marked': False}) for k, w, i in QROWS], state=SAVED25)

# ---- mutants: one part of the fix undone; the checks named must turn red --------------------------------------------------
# name: ([(file, text, instead)], [checks that must be red])
GUARD = "if (viewer ? !_pnbPaginationShown() : !$('#viewOptionPagination').is(':checked')) return;"
EARLY = (MAIN, 'if (!penumbra_vars.isAdmin || isNoAdmView) {\r\n                    applyUserViewRestrictions(decodedState.viewOptions);',
         'if (isNoAdmView) {\r\n                    applyUserViewRestrictions(decodedState.viewOptions);')
MUTANTS = {
    'prefpass': ([(MAIN, '&& !_pnbRowsCap && !_pnbPagerClosed()) {', '&& !_pnbRowsCap) {')], ['hid-kept-reader.every', 'hid-kept-noadm.every', 'hid-big-kept.every', 'hid-keptnone.every']),
    'prefbuild': ([(MAIN, 'if (!currentLoadedStateName || _pnbPagerClosed()) return;', 'if (!currentLoadedStateName) return;')], ['hid-kept-reader.neverUsed', 'hid-kept-noadm.neverUsed']),
    'guard': ([(MAIN, GUARD, "if (!$('#viewOptionPagination').is(':checked')) return;")], ['big-reader.capped', 'big-noadm.capped', 'big-pivot-reader.left', 'big-group-reader.left', 'tile-table.capped']),
    'guard-box': ([(MAIN, GUARD, 'if (!_pnbPaginationShown()) return;')], ['box-popped.every']),   # an editor's box, popped out, is not in this document
    'guardaddr': ([(MAIN, "if (viewer && (_penumbraRowsOverride() === 'all'", "if (false && (_penumbraRowsOverride() === 'all'")], ['big-url-all-reader.every', 'big-link-all-reader.every', 'big-url-all-noadm.every', 'big-link-all-noadm.every']),
    'guardaddr-all': ([(MAIN, "if (viewer && (_penumbraRowsOverride() === 'all'", "if ((_penumbraRowsOverride() === 'all'")], ['big-url-all-editor.capped', 'big-link-all-editor.capped']),
    'guardtile': ([(MAIN, 'if (viewer && _penumbraTablelessEmbed()) return;', '')], ['tile-header.quiet']),
    'guardtile-all': ([(MAIN, 'if (viewer && _penumbraTablelessEmbed()) return;', 'if (_penumbraTablelessEmbed()) return;')], ['tile-header-editor.asBefore']),
    # (marksweep, 2026-12-07) a reader gets applyUserViewRestrictions before the rows too, as the preview did: for these two either path is enough, so both go
    'shown-early': ([(MAIN, '        if (_pnbPagerClosed()) return false;\r\n', ''), EARLY], ['hid-big-reader.every']),
    'flags-late': ([(MAIN, "                    window._penumbraHidePagination = !!(_pnbLockVo && _pnbLockVo.hidePagination);", "                    "),
                    (MAIN, "                window._penumbraHidePagination = !penumbra_vars.isAdmin && !!(decodedState && decodedState.viewOptions && decodedState.viewOptions.hidePagination);", "                "), EARLY],
                   ['hid-big-reader.every', 'hid-kept-reader.neverUsed', 'hid-snap-reader.every']),
    # an editor is kept out twice (the flag is never set for them, and the helper asks who it is): either is enough, so both go
    'editor-closed': ([(MAIN, "return !!window._penumbraHidePagination && (!penumbra_vars.isAdmin || !!isNoAdmView) && (own === true || !(typeof _pnbRowsByLink === 'function' && _pnbRowsByLink()));",
                         "return !!window._penumbraHidePagination && (own === true || !(typeof _pnbRowsByLink === 'function' && _pnbRowsByLink()));"),   # (2026-12-26, faultfix2) a link's rows= is asked in the same line (never-closed too)
                       (MAIN, 'window._penumbraHidePagination = !penumbra_vars.isAdmin && !!(decodedState', 'window._penumbraHidePagination = !!(decodedState')],
                      ['hid-editor.paged', 'qa-editor-hid.next', 'qa-editor-hid.last', 'qa-editor-hid.rows', 'qa-editor-hid.typed']),
    'never-closed': ([(MAIN, "return !!window._penumbraHidePagination && (!penumbra_vars.isAdmin || !!isNoAdmView) && (own === true || !(typeof _pnbRowsByLink === 'function' && _pnbRowsByLink()));", 'return false;')],
                     ['hid-kept-reader.every', 'hid-group.noPerGroup', 'hid-snap-reader.every', 'qa-reader-hid.next', 'hid-kept-reader.neverUsed', 'hid-group.left',
                      'qa-reader-hid.prev', 'qa-reader-hid.first', 'qa-reader-hid.last', 'qa-reader-hid.rows', 'qa-reader-hid.typed']),
    'move': ([(MAIN, "        if (_pgShut) $(this).val('all');\r\n", '')], ['hid-nokept.moved']),
    'movestore': ([(MAIN, '&& !_pnbViewLink && !_pgShut && !_pnbSnapReportRows) {', '&& !_pnbViewLink && !_pnbSnapReportRows) {')], ['hid-nokept.moved', 'hid-moved-kept.moved']),   # (2026-12-26, faultfix2) snaprows
    'keepview': ([(MAIN, 'var rpp = (_pnbPagerClosed(true) || (_pnbRowsCap && !_pnbViewLink.r)) ? null', 'var rpp = (_pnbRowsCap && !_pnbViewLink.r) ? null')], ['hid-keepview.untouched']),
    'reset': ([(MAIN, 'drop(REPORT_PREFS_KEY, !_pnbPagerClosed());', 'drop(REPORT_PREFS_KEY, true);')], ['hid-reset.untouched']),
    'snap': ([(MAIN, 'if (_penumbraUrlOverrides && _penumbraUrlOverrides.snap && _pnbPagerClosed()) {', 'if (false) {')], ['hid-snap-reader.every', 'hid-snap-noadm.every']),
    'pergroup': ([(GCAP, " || !!(hm && typeof hm.pagerClosed === 'function' && hm.pagerClosed())", '')], ['hid-group.noPerGroup']),
    'qa-page': ([(PAL, '            if (pagerShut()) { return PAGER_SHUT; }\n', '')], ['qa-reader-hid.next', 'qa-reader-hid.prev', 'qa-reader-hid.first', 'qa-reader-hid.last']),
    'qa-rows': ([(PAL, 'avail: function () { return pagerShut() ? PAGER_SHUT : true; },', 'avail: true,')], ['qa-reader-hid.rows']),
    'qa-typed': ([(PAL, 'if (pagerShut()) { off = true; why = PAGER_SHUT; }', 'if (false) { }')], ['qa-reader-hid.typed']),
    'qa-mark': ([(PAL, "        nextpage: 'paginationControls', prevpage: 'paginationControls', firstpage: 'paginationControls', lastpage: 'paginationControls',", '        ')],
                ['qa-editor-hid.next', 'qa-editor-hid.prev', 'qa-editor-hid.first', 'qa-editor-hid.last']),
    'qa-markrows': ([(PAL, "if (e.id.indexOf('combo:rows:') === 0) { return 'paginationControls'; }", '')], ['qa-editor-hid.rows']),
    'qa-marktyped': ([(PAL, "uhTool: kind === 'page' ? 'paginationControls' : ''", "uhTool: ''")], ['qa-editor-hid.typed']),
    'qa-markall': ([(PAL, "uhTool: kind === 'page' ? 'paginationControls' : ''", "uhTool: 'paginationControls'")], ['qa-editor-hid.row']),
    # (capkeep) the record of the cap, and where it ends
    'cap-stays': ([(MAIN, 'if (_pnbRowsCap && $s.val() === _pnbRowsCap.to) return;', '')],
                  ['keep-run.chip', 'keep-run.save', 'keep-run.saveAgain', 'keep-copy.save', 'keep-calc.save', 'keep-empty.save', 'keep-pivot.save', 'keep-group.save', 'keep-waive.stays']),
    'cap-pref': ([(MAIN, "            _pnbRowsCap = null;   // (2026-12-07, capkeep) their own pick", '            // their own pick')], ['keep-tab200.save']),
    'cap-explore': ([(MAIN, "        _pnbRowsCap = null;   // (2026-12-07, capkeep) this table's own 200", "        // this table's own 200")], ['keep-explore.save']),
    'cap-keepview': ([(MAIN, '(_pnbPagerClosed(true) || (_pnbRowsCap && !_pnbViewLink.r)) ? null', '_pnbPagerClosed(true) ? null')], ['keep-link-reader.keep', 'keep-link-editor.keep', 'keep-link-again.keep']),
    'cap-keepview-all': ([(MAIN, '(_pnbRowsCap && !_pnbViewLink.r)) ? null', '_pnbRowsCap) ? null')], ['keep-link-all.keep']),
    'snaphead-css': ([(CSS, 'body.restrict-snapshots #pnbSnapHdrCompare,', '')], ['snaphead-off-reader.head', 'snaphead-off-noadm.head']),
    # marked as the header is drawn and again by the markers' pass: either is enough, so both go
    'snaphead-mark': ([(MAIN, "penumbraMarkUserHiddenFor('viewOptionSnapshots', $panel.find('#pnbSnapHdrCompare'));", ''), (MAIN, '#snapAnalysisDock .snap-modify-link, #pnbSnapHdrCompare', '#snapAnalysisDock .snap-modify-link')],
                      ['snaphead-off-editor.head', 'snaphead-toggle-editor.off']),
    'snaphead-target': ([(MAIN, '#snapAnalysisDock .snap-modify-link, #pnbSnapHdrCompare', '#snapAnalysisDock .snap-modify-link')], ['snaphead-toggle-editor.off']),
    'snaphead-ring': ([(CSS, '#snapshotHeaderPanel #pnbSnapHdrCompare.pnb-user-hidden,', '')], ['snaphead-off-editor.head', 'snaphead-toggle-editor.off']),
}

# ---- the stage, its server and the browser --------------------------------------------------------------------------------
stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_pgv_'))
def put(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def fill_stage():
    html = mk_harness.build(read_t('index.php'))
    put('harness.html', html)
    put('help_stub.js', 'window.__HELP_STUB = "";\n')
    for f in ('seed.js', 'page.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
    extra = {}
    for name in ORDER:
        for i, s in enumerate(CASES[name]['steps']):
            if isinstance(s[2], tuple) and s[2][0] == 'open': extra['%s~%d' % (name, i)] = s[2][1]
    put('cfg.js', 'window.__PVALL = %s;\n' % json.dumps(dict({k: v['cfg'] for k, v in CASES.items()}, **extra)))
    for f in sorted(set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', html))):
        if not os.path.exists(os.path.join(stage, f)):
            shutil.copyfile(pick(os.path.join('css' if f.endswith('.css') else 'js', f)), os.path.join(stage, f))

hp, dp = free_port(), free_port()
srv = edge = None
def start():
    global srv, edge
    srv = pnbserve.start(hp, stage)
    edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions',
                             '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900', '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(150):
        try: jget('version'); return
        except Exception: time.sleep(0.2)
    raise SystemExit('Edge did not answer')
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/%s' % (dp, p), method=m), timeout=10).read() or b'null')

class Tab:
    def __init__(self):
        self.t = jget('new?about:blank', 'PUT'); self.n = 0
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=180, suppress_origin=True)
        for m, p in (('Page.enable', {}), ('Runtime.enable', {}), ('Network.enable', {}), ('Network.setCacheDisabled', {'cacheDisabled': True}), ('Emulation.setFocusEmulationEnabled', {'enabled': True})): self.call(m, p)
    def call(self, m, p=None):
        self.n += 1; i = self.n
        self.ws.send(json.dumps({'id': i, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == i:
                if 'error' in r: raise RuntimeError(r['error'].get('message'))
                return r.get('result', {})
    def js(self, expr):
        r = self.call('Runtime.evaluate', {'expression': '(async () => { const r = await (%s); return JSON.stringify(r === undefined ? null : r); })()' % expr,
                                           'awaitPromise': True, 'returnByValue': True, 'userGesture': True})
        if r.get('exceptionDetails'): raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'].get('text'))[:600])
        v = r.get('result', {}).get('value')
        return json.loads(v) if v is not None else None
    def wait(self, expr, sec=60):
        t = time.time()
        while time.time() - t < sec:
            try:
                if self.js(expr): return True
            except Exception: pass
            time.sleep(0.1)
        return False
    def go(self, cfg, qs):
        pnbserve.open_page(self.call, 'http://127.0.0.1:%d/harness.html?scn=x&pv=%s&id=lrfix%s' % (hp, cfg, qs))
        if not self.wait('document.readyState === "complete" && !!window.PVT && location.search.indexOf(%s) >= 0' % json.dumps('pv=' + cfg + '&')): raise RuntimeError('the page did not load')
        if not self.js('PVT.settled()'): raise RuntimeError('the page did not settle: ' + json.dumps(self.js('PVT.state()'))[:700] + ' errors ' + json.dumps(self.js('PVT.errors()'))[:700])
    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, self.t['id']), timeout=10).read()
        except Exception: pass

def differs(got, want):
    if not isinstance(want, dict): return {} if got == want else {'': [got, want]}
    if not isinstance(got, dict): return {'': [got, want]}
    return {k: [got.get(k), v] for k, v in want.items() if got.get(k) != v}

def run_case(name):
    c, out, tab = CASES[name], [], Tab()
    try:
        tab.go(name, c['qs'])
        if show: print('   %s opened %s' % (name, json.dumps(tab.js('PVT.state()'))))
        for i, (check, new, do, want) in enumerate(c['steps']):
            got = None
            if isinstance(do, tuple) and do[0] == 'value': got = tab.js(do[1])
            elif isinstance(do, tuple) and do[0] == 'open':
                tab.go('%s~%d' % (name, i), do[2] + '&pvkeep=1'); got = tab.js('PVT.state()')
            elif isinstance(do, tuple) and do[0] == 'reload':
                b = tab.js('window.__pvBoot')
                tab.js('(%s, 1)' % do[1])
                if not tab.wait('window.__pvBoot > %d && !!window.PVT' % b, 15): got = 'the page did not reload'
                else: tab.js('PVT.settled()'); got = tab.js(do[2])
            else:
                if do: tab.js('(async () => { await (%s); await PVT.sleep(400); return PVT.settled(); })()' % do)
                got = tab.js('PVT.state()')
            d = differs(got, want)
            if show: print('   %s.%s %s' % (name, check, json.dumps(got)))
            out.append(('%s.%s' % (name, check), not d, new, 'got / wanted %s%s' % (json.dumps(d), ('   ' + json.dumps(got)[:420]) if '' not in d else '') if d else ''))
        err = tab.js('PVT.errors()')
        out.append((name + '.noErrors', not err, False, json.dumps(err)[:600] if err else ''))
    except Exception as e:
        out.append((name + '.ran', False, None, str(e)[:900]))   # the page itself broke: never counts as a check that caught something
    finally:
        tab.close()
    return out

def apply_mutant(name):
    edits, must = MUTANTS[name]
    texts = {}
    for rel, old, new in edits:
        s = texts.get(rel) or read_t(rel)
        if s.count(old) != 1: raise SystemExit('mutant %s: its text is there x%d: %r' % (name, s.count(old), old[:90]))
        texts[rel] = s.replace(old, new)
    return texts, must

rc = 1
try:
    fill_stage(); start()
    print('under test: %s' % (src_root if not control else src_root + ' (control)'))
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            texts, must = apply_mutant(m)
            for rel, s in texts.items(): put(os.path.basename(rel), s)
            res = [r for c in sorted({x.split('.')[0] for x in must}, key=ORDER.index) for r in run_case(c)]
            for rel in texts: shutil.copyfile(pick(rel), os.path.join(stage, os.path.basename(rel)))
            red = [a for a, p, _, _ in res if not p]
            dead = [a for a in red if a.endswith('.ran') or a.endswith('.noErrors')]
            good = not dead and all(x in red for x in must)
            ok += good; bad += not good
            print('  %s  mutant %-14s red: %s%s' % ('PASS' if good else 'FAIL', m, ' '.join(red), '' if good else '   MISSED ' + ' '.join(x for x in must if x not in red)), flush=True)
            if dead: print('        ' + ' | '.join('%s %s' % (a, d) for a, p, _, d in res if a in dead)[:900])
        print('SUMMARY mutants caught=%d missed=%d' % (ok, bad))
        rc = 0 if not bad else 1
    else:
        res = []
        for name in (scn_only.split(',') if scn_only else [n for n in ORDER if control != 1 or not n.startswith(('keep-', 'snaphead-'))]):
            t0 = time.time(); r = run_case(name); res += r
            for a, p, new, d in r: print('  %s  %-32s %s' % ('PASS' if p else 'FAIL', a, d[:900]), flush=True)
            if show: print('   (%s %.1f s)' % (name, time.time() - t0))
        failed = [a for a, p, _, _ in res if not p]
        print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(failed), len(failed), ' '.join(failed)))
        if control:
            green = [a for a, p, new, _ in res if new == control and p]
            red = [a for a, p, new, _ in res if new != control and not p]
            print('CONTROL: new checks green without the fix (unexpected): %s' % (' '.join(green) or 'none'))
            print('CONTROL: other checks red without the fix (unexpected): %s' % (' '.join(red) or 'none'))
            rc = 0 if not green and not red else 1
        else: rc = 0 if res and not failed else 1
    print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED'))
finally:
    pnbserve.end(stage, srv)
sys.exit(rc)
