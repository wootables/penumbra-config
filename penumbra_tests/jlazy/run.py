# =============================================================================
# JLAZY SUITE (2026-12-09)
#
# Report Journal cells of rows off the page wait (jlazy, ae657d8): the journal's flat pass gives a row the page or the
# search does not show its toggle, pick-list, date, who / when and Notes cells EMPTY (data-pnb-lazy) and marks the row
# (data-pnb-jlz); main.js's lazy fills draw them through Penumbra.journalLazyRow when the row is shown or read; the
# totals read the state (Penumbra.journalSumText), Find reads it too (Penumbra.journalCellText). This suite proves that
# is INVISIBLE: each scenario loads the REAL main.js + penumbra_find.js twice - the build BEFORE jlazy (every journal
# cell drawn) and the build under test - through the real run path on a journal fixture bigger than one page (180
# rows, 25 a page; two toggles with who / when, a pick list, a date column, Notes, every shown journal column
# summarised in the totals footer), drives one thing that shows or reads rows, and requires
#   D-*  identical fingerprints: the table as displayed (head, rows on screen, totals footer), every row's journal cells
#        after a fill (className, display, data-jsig, data-field-value, innerHTML), the grouped view, the cards, Find's
#        matches, every export / copy output, whole
#        Scenarios: load; a pass with nothing new (quiet); page turns; Rows = All; a search and its clear; sorts by a
#        toggle, a pick list, a date and Notes; grouping by a toggle and a pick list; reports saved grouped (by a data
#        column, by a journal column); Who / When off and on while grouped (a journal pass that builds the groups
#        again: groupwho) and flat (whoflip); column filters on a pick list and a who column; Find (a pick-list label, a
#        note's text, a name, a day, stepping to a match on another page); CSV / TSV / JSON exports; Copy as HTML /
#        CSV / TSV / JSON and the Copy template naming every journal column by its label (copytpl); the cards and
#        their copy; journal columns split among the data columns (split); a format() rule on a pick list (fmt); 320
#        rows, so lazy data rows too (mixed); &lazycells=off (killswitch)
#   E-*  no page errors on either build
#   L-*  the build under test's census: no journal cell waiting on a row on screen, no row on screen marked, every
#        marked row's cells all waiting, none waiting in the grouped view, none never drawn in the rows an export or a
#        copy read; at load every row off the page EMPTY and marked and the registry holding the 13 journal columns
#        (boot, split, mixed); &lazycells=off: nothing waits (killswitch)
#   W-quiet  a journal pass with nothing new for the rows off the page writes nothing there (the jlz skip)
#
#   py -3 run.py                              build under test = live js\main.js + js\penumbra_find.js; the build before
#                                             = the same files with jlazy taken out (jlazy_pairs.json, checked equal to
#                                             a3332ef byte for byte), else git a3332ef - the commit jlazy went on
#   py -3 run.py --candidate F --candidate-find F2 --candidate-cellsel F3      another build (a stage before a deploy)
#   py -3 run.py --baseline auto|unpatch|git|FILE   [--baseline-find FILE]
#   py -3 run.py --control                    build under test := the build before: exactly CONTROL_RED go red
#   py -3 run.py --mutant NAME / --mutants    pieces of jlazy broken in the build under test: each must be caught
#   --scn a,b    --verbose    --dump DIR (each page's whole result as JSON, for a look)
# Headless Edge over CDP, the tab in front with focus emulation (a tab in the background gets no animation frames: once
# the column-widths module's header stamps went missing); stages into %TEMP% (pnb_jz_*, removed at the end); writes
# nothing to the webroot. Needs Python 3 + websocket-client. A whole run is about 4 minutes, --mutants about 5.
# =============================================================================
import hashlib, json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
GIT_DIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\penumbra_git'
GIT_BEFORE = 'a3332ef'   # the commit before jlazy (ae657d8^): main.js 29220973e2e0, penumbra_find.js 7d948c73b8ba
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_tiles.js',
        'penumbra_people.js', 'penumbra_daybox.js', 'penumbra_colwidths.js', 'penumbra_grouplist.js', 'penumbra_cellsel.js', 'penumbra_cards.js',
        'penumbra_fields.js']
CSS = ['main.css', 'density.css', 'penumbra_journal.css', 'penumbra_fields.css', 'penumbra_cards.css', 'penumbra_cellsel.css',
       'penumbra_find.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css']
SCN = [('boot', ''), ('quiet', ''), ('pages', ''), ('rowsall', ''), ('search', ''),
       ('sorttoggle', ''), ('sortpick', ''), ('sortdate', ''), ('sortnotes', ''),
       ('group', ''), ('savedgroup', ''), ('savedjgroup', ''), ('groupwho', ''), ('filter', ''), ('find', ''),
       ('exports', ''), ('copyhtml', ''), ('copycsv', ''), ('copytsv', ''), ('copyjson', ''), ('copytpl', ''), ('cards', ''),
       ('split', ''), ('whoflip', ''), ('fmt', ''), ('mixed', '&n=320'), ('killswitch', '&lazycells=off'),
       ('latenotes', ''), ('copycols', ''), ('copybig', '&n=5200')]
# (2026-12-16, hssweep) The build under test alone answers these (whole columns copied: newer than the build before)
APP_ONLY = ['copycols', 'copybig']
# At load every row off the page is EMPTY and marked, the registry holds the journal's 13 columns, the first waiting
# row is the first one past page 1 (25 a page).
LOAD_EMPTY = ['boot', 'split', 'mixed']
# The control (the build before jlazy, as the build under test): nothing waits - only these go red.
CONTROL_RED = ['L-boot', 'L-split', 'L-mixed']
# Checks on the APP, not on jlazy (notesum, 2026-12-09), read on the build under test alone and left out of --control:
# the build before was cut from the same app, so it answers them the same, right or wrong.
#   N-latenotes  the row-note counts land after the toggles' answer has built the totals (harness.html holds them):
#                the Notes total (count_filled) was stale just before they landed and follows them - at load, after a
#                page turn, after a sort. Before notesum it stayed 0 (loadJournalRowNotes only scheduled the repaint)
#   N-copycols   whole journal columns copied with the rows off the page never drawn: the text the same columns give once
#                every row has been on screen; a report that leaves notes out of copies: all but them, and it says so
#   N-copybig    one journal column of 5,200 rows: "Preparing 5,200 rows..." goes up (every journal cell of a row is drawn)
APP_CHECKS = ['N-latenotes', 'N-copycols', 'N-copybig']
# Mutants that need a fix the build under test may not have yet: skipped (not failed) when their anchor is missing
NEEDS_FIX = {'m-notesum': 'notesum (2026-12-09)'}

M, FJ = 'main', 'find'
MUTANTS = {
    # penumbraFillLazyColumns draws no journal cell: a sort, a grouping, a column reader reads EMPTY cells
    'm-fillcols': ([(M, "                filled += window.Penumbra.journalLazyRow(row, jctx, jWant);\r\n", "")],
                   ['D-sorttoggle', 'D-sortpick', 'D-sortdate'], ['sorttoggle', 'sortpick', 'sortdate', 'group']),
    # the row fills (_pnbFillRowWith) draw no journal cell: a page turned, Rows = All, the exports, the copies, the cards
    'm-fillrow': ([(M, "                filled += window.Penumbra.journalLazyRow(row, ctx.j, null);\r\n", "")],
                  ['D-pages', 'L-pages', 'D-rowsall', 'D-exports', 'L-exports', 'D-copyhtml', 'D-cards'],
                  ['pages', 'rowsall', 'exports', 'copyhtml', 'cards']),
    # the row fills' context does not see the journal's columns: their cells are filled as data cells (from nothing)
    'm-ctxjr': ([(M, "            if (_pnbIsJournalCol(id)) { jr = true; any = true; }\r\n", "")],
                ['D-pages', 'D-exports'], ['pages', 'exports']),
    # the journal's columns never listed in the lazy registry: no fill knows they wait
    'm-register': ([(M, "            if (structure && table.id === 'resultsTable') lazyRegister(_jLazyMarked ? wantedJournalCols(toggles, notesOn, fields) : null);\r\n",
                     "            if (structure && table.id === 'resultsTable') lazyRegister(null);\r\n")],
                   ['L-boot', 'D-pages', 'L-pages'], ['boot', 'pages']),
    # a journal-driven grouped rebuild (Who / When back on while grouped) clones flat rows whose hidden journal columns'
    # cells still wait (fillFlatLazy skipped; penumbraFillVisibleLazyColumns fills only the showing columns)
    'm-fillflat': ([(M, "            if (_jPainting) { fillFlatLazy(); return; }\r\n", "            if (_jPainting) { return; }\r\n")],
                   ['D-groupwho', 'L-groupwho'], ['groupwho', 'savedgroup', 'savedjgroup', 'group']),
    # the grouped width probe's journal branch: no journal cell waits by the time it samples (penumbraFillVisibleLazyColumns
    # and journalPaintFlat run first in rebuildGroupedView) - redundant by design, must stay GREEN
    'eq-probe': ([(M, "            if (_jc) window.Penumbra.journalLazyRow(row, _jc, null);\r\n", "")], [], ['group', 'savedgroup', 'savedjgroup']),
    # the totals read no state: each waiting cell they read is drawn first (the fallback) - same totals, but every row
    # off the page is drawn as the page loads (what jlazy took away)
    'm-sumnull': ([(M, "        try { return (P && P.journalSumText) ? P.journalSumText(colId, row) : null; } catch (e) { return null; }\r\n",
                    "        return null;\r\n")], ['L-boot'], ['boot']),
    # the totals read a waiting toggle cell wrong
    'm-sumtext': ([(M, "            if (d.k === 't') return pasted ? '' : (ownMeta(st[d.key], rk) ? '1' : '0');\r\n",
                    "            if (d.k === 't') return pasted ? '' : '0';\r\n")], ['D-boot'], ['boot']),
    # the totals' draw-and-read fallback (journalSumText answered null): only for a column the state does not know -
    # redundant by design here, must stay GREEN
    'eq-readfill': ([(M, "                        _pnbJournalFillForRead(row, _jSumLazy);\r\n", "")], [], ['boot', 'search']),
    # Find reads nothing in a waiting journal cell (journalCellText)
    'm-celltext': ([(M, "            if (cid.indexOf('__JOURNAL') !== 0 || !rowMap) return null;\r\n", "            return null;\r\n")],
                   ['D-find'], ['find']),
    # Find takes a waiting journal cell for a data cell (penumbra_find.js)
    'm-findjr': ([(FJ, "            cols.push({ i: i, id: id, name: nm, ro: undefined, jr: id.indexOf('__JOURNAL') === 0 });\n",
                   "            cols.push({ i: i, id: id, name: nm, ro: undefined, jr: false });\n")], ['D-find'], ['find']),
    # the jlz skip gone: every pass walks every row off the page again (the cost jlazy took away) - the writes say so
    'm-jlzskip': ([(M, "                    if (off && jSig !== null && tr.getAttribute('data-pnb-jlz') === jSig) { _jLazyMarked = true; continue; }\r\n", "")],
                  ['W-quiet'], ['quiet']),
    # the jlz skip blind to the headings: a marked row off the page is skipped after the journal's columns changed
    'm-jlzstale': ([(M, "                    if (off && jSig !== null && tr.getAttribute('data-pnb-jlz') === jSig) { _jLazyMarked = true; continue; }\r\n",
                     "                    if (off && jSig !== null && tr.hasAttribute('data-pnb-jlz')) { _jLazyMarked = true; continue; }\r\n")],
                   ['D-whoflip'], ['whoflip']),
    # a journal column named by its LABEL fills nothing (penumbraFillLazyColumnsByName's sentinel): the Copy template's
    # {Flagged by} / {Flagged on} (hidden columns: no row fill draws them) read EMPTY cells in the rows off the page.
    # (A format() rule reads a journal column from the state by the row's key, not from the cell: fmt stays green.)
    'm-sentinel': ([(M, "        var _jsf = window.Penumbra && window.Penumbra.journalSentinelFor;\r\n        if (_jsf) Array.from(want).forEach(function (u) { var s = _jsf(u); if (s) want.add(String(s).toUpperCase()); });\r\n", "")],
                   ['D-copytpl'], ['copytpl', 'fmt']),
    # every row drawn in full again (lazy off): L-boot must notice
    'm-eager': ([(M, "                    var off = !!lazy && (tr.style.display === 'none' || tr.classList.contains('search-hidden'));\r\n",
                  "                    var off = false;\r\n")], ['L-boot'], ['boot']),
    # a drawn toggle cell keeps its waiting mark
    'm-unlazy': ([(M, "                if (_rfHad) { var _rfBox = cell.querySelector('.journal-toggle-box'); if (_rfBox) { try { _rfBox.focus({ preventScroll: true }); } catch (eRf2) { } } }\r\n            }\r\n            unLazy(cell);\r\n",
                   "                if (_rfHad) { var _rfBox = cell.querySelector('.journal-toggle-box'); if (_rfBox) { try { _rfBox.focus({ preventScroll: true }); } catch (eRf2) { } } }\r\n            }\r\n")],
                 ['L-pages'], ['pages']),
    # the one-insert template forgets a hidden column is hidden
    'm-tplhide': ([(M, "                            : (tcol.indexOf(TOGGLE_COL_PREFIX) === 0 ? 'journal-toggle-col' : 'journal-who-col')), hiddenCol[tcol]);\r\n",
                    "                            : (tcol.indexOf(TOGGLE_COL_PREFIX) === 0 ? 'journal-toggle-col' : 'journal-who-col')), false);\r\n")],
                   ['D-pages'], ['pages']),
    # no template: each cell of a row off the page made and placed on its own - the same cells, must stay GREEN
    'eq-notpl': ([(M, "                if (together) {\r\n                    lazyTpl = document.createDocumentFragment();\r\n",
                   "                if (false) {\r\n                    lazyTpl = document.createDocumentFragment();\r\n")], [], ['boot', 'pages', 'sorttoggle']),
    # (hssweep) a copy of whole columns: the journal's cells not asked for / only the one column's counted / drawn as data cells
    'm-copynofill': ([(M, "        ids.forEach(function (id) {\r\n            if (!ctx.vis[id]) return;\r\n            want[id] = any = true;\r\n            if (_pnbIsJournalCol(id)) jr = true;\r\n        });\r\n",
                       "        ids.forEach(function (id) {\r\n            if (!ctx.vis[id] || _pnbIsJournalCol(id)) return;\r\n            want[id] = any = true;\r\n        });\r\n")], ['N-copycols'], ['copycols']),
    'm-copycount': ([(M, " || (jr && _pnbIsJournalCol(cells[c].getAttribute('data-column'))))) n++;", ")) n++;")], ['N-copybig'], ['copybig']),
    # (notesum) the note counts' answer only schedules the repaint again: a Notes total built before they landed stays
    'm-notesum': ([(M, "nothing reads it.\r\n                refreshJournalDerivedViews();\r\n",
                    "nothing reads it.\r\n                scheduleApply();\r\n")], ['N-latenotes'], ['latenotes']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
cand_path = opt('--candidate', os.path.join(APP, 'js', 'main.js'))
cand_find_path = opt('--candidate-find', os.path.join(APP, 'js', 'penumbra_find.js'))
cand_csel_path = opt('--candidate-cellsel', os.path.join(APP, 'js', 'penumbra_cellsel.js'))   # (hssweep) for copycols / copybig
base_mode = opt('--baseline', 'auto')
base_find_path = opt('--baseline-find', None)
scn_arg = opt('--scn', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
verbose = flag('--verbose')
dump_dir = opt('--dump', None)   # each page's whole result as JSON, for a look (a folder of your own)
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')
def h12(t): return hashlib.sha256(t.encode('utf-8', 'surrogateescape')).hexdigest()[:12]
def git_blob(rel):
    r = subprocess.run(['git', '--git-dir=' + GIT_DIR, 'cat-file', 'blob', '%s:%s' % (GIT_BEFORE, rel)], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0: raise SystemExit('git cat-file %s:%s failed: %s' % (GIT_BEFORE, rel, r.stderr.decode('utf-8', 'replace').strip()))
    return r.stdout.decode('utf-8', 'surrogateescape')
PAIRS = json.load(open(os.path.join(HERE, 'jlazy_pairs.json'), encoding='utf-8'))
def unpatch(text, key):
    # jlazy taken out of a build that has it: each hunk's new text (there exactly once) back to its old text, last first
    for k, p in reversed(list(enumerate(PAIRS[key]['pairs']))):
        alt = p if isinstance(p[0], list) else [p]   # (2026-12-25, faultfix) the same hunk as a later build has it: the one that is there
        fit = [x for x in alt if text.count(x[1]) == 1]
        if len(fit) != 1: return None, '%s: jlazy hunk %d is there %s times: %r' % (key, k + 1, '/'.join(str(text.count(x[1])) for x in alt), alt[0][1][:70])
        text = text.replace(fit[0][1], fit[0][0])
    return text, None
def baseline(cand_text, key, rel, mode, override):
    if override: return read_b(override), override
    if mode not in ('auto', 'unpatch', 'git'): return read_b(mode), mode
    if mode in ('auto', 'unpatch'):
        t, why = unpatch(cand_text, key)
        if t is not None: return t, 'the build under test without jlazy (jlazy_pairs.json)'
        if mode == 'unpatch': raise SystemExit('--baseline unpatch: ' + why)
        print('NOTE: %s - the build before comes from git %s instead' % (why, GIT_BEFORE))
    return git_blob(rel), 'git %s:%s' % (GIT_BEFORE, rel)

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = ['openSettingsPanel', 'runTableSearch', 'applyPagination', 'getExportData', 'loadScript']
    h = ('\r\n;try { window.__HC = { lazyCols: function () { try { return eval("_pnbLazyCols"); } catch (e) { return null; } },'
         ' setPage: function (p) { currentPage = p; applyPagination(); }, getPage: function () { return currentPage; } }; } catch (e) { window.__HC_ERR = String(e); }\r\n'
         'try { [' + ','.join('"%s"' % n for n in names) + '].forEach(function (k) { try { window.__HC[k] = eval(k); } catch (e) { (window.__HC_MISSING = window.__HC_MISSING || []).push(k); } }); } catch (e) { window.__HC_ERR2 = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    out = out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
    import re
    sl = re.search(r'\n    function showLoading\([^)]*\) \{', out)   # (hssweep) what each cover says
    if sl: out = out[:sl.end()] + '\n        (window.__HC_SHOWS = window.__HC_SHOWS || []).push(String(arguments[0]));' + out[sl.end():]
    return out
def mutate(texts, name):
    texts = dict(texts)
    for which, old, new in MUTANTS[name][0]:
        if texts[which].count(old) != 1: raise SystemExit("mutant '%s': anchor found %d times in %s: %r" % (name, texts[which].count(old), which, old[:90]))
        texts[which] = texts[which].replace(old, new)
    return texts

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_jz_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
shutil.copyfile(cand_csel_path, os.path.join(stage, 'penumbra_cellsel.js'))
for f in CSS: shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
for f in ('harness.html', 'driver.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'profile'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

def run_page(scn, extra):
    t = jget('/json/new?about:blank', 'PUT')
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=300, suppress_origin=True)
    n = [0]
    def call(m, p=None):
        n[0] += 1; mid = n[0]
        ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    try:
        # every build is written to the same main_hc.js / penumbra_find.js: never let the browser serve a cached copy
        call('Network.enable')
        call('Network.setCacheDisabled', {'cacheDisabled': True})
        # the tab in front and focused: a tab the browser treats as in the background gets no animation frames, and the
        # column-widths module stamps the headers on a frame (once a page missed it: the headers' + - 0 hint was gone)
        call('Page.bringToFront')
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html?id=jzfix&scn=%s%s' % (hp, scn, extra))
        t0 = time.time()
        while time.time() - t0 < 300:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (300 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def run_build(texts, scns, tag):
    open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(texts[M]).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_find.js'), 'wb').write(texts[FJ].encode('utf-8', 'surrogateescape'))
    out = {}
    for s, x in SCN:
        if s not in scns: continue
        r = run_page(s, x)
        # a page that never finished LOADING or got no animation frames (harness hiccups) gets one retry; a build that
        # cannot load fails both times
        if r.get('fatal') and ('never finished loading' in r['fatal'] or 'no animation frames' in r['fatal']):
            r = run_page(s, x); r['retried'] = True
        out[s] = r
        if dump_dir:
            os.makedirs(dump_dir, exist_ok=True)
            json.dump(r, open(os.path.join(dump_dir, '%s_%s.json' % (tag, s)), 'w', encoding='utf-8'), indent=1)
    return out

def first_diff(a, b):
    a = json.dumps(a, sort_keys=True); b = json.dumps(b, sort_keys=True)
    n = min(len(a), len(b)); i = 0
    while i < n and a[i] == b[i]: i += 1
    return 'at %d: before %r / under test %r' % (i, a[max(0, i - 80):i + 120], b[max(0, i - 80):i + 120])

def lcheck(s, r):
    bad = []
    for name, c in sorted((r.get('cen') or {}).items()):
        for k, what in (('jWaitShown', 'journal cells waiting on rows on screen'), ('jlzShown', 'rows on screen marked jlz'),
                        ('jlzBad', 'marked rows with a journal cell drawn'), ('gWait', 'cells waiting in the grouped view'),
                        ('dWaitShownVis', 'data cells waiting in shown columns of rows on screen')):
            if c.get(k): bad.append('%s: %s %s' % (name, c.get(k), what))
        if name.startswith('read:') and c.get('jUndrawnKept'):
            bad.append('%s: %s journal cells never drawn in rows the search keeps, after a read of them all' % (name, c.get('jUndrawnKept')))
    c0 = r.get('cen0') or {}
    why = ''
    if s in LOAD_EMPTY:
        reg = c0.get('reg') or []
        ok0 = c0.get('off', 0) > 0 and c0.get('offEmpty') == c0.get('off') and c0.get('firstWait') == 25 and len(reg) == 13
        if s == 'mixed': ok0 = ok0 and c0.get('dWait', 0) > 0
        if not ok0: bad.append('at load: %s of %s rows off the page EMPTY and marked, first waiting row %s, registry %s journal columns%s'
                               % (c0.get('offEmpty'), c0.get('off'), c0.get('firstWait'), len(reg), (', lazy data cells %s' % c0.get('dWait')) if s == 'mixed' else ''))
        why = '; at load %s of %s rows off the page EMPTY and marked, registry %d columns' % (c0.get('offEmpty'), c0.get('off'), len(reg))
    if s == 'killswitch':
        waits = [(n, c.get('jWait')) for n, c in sorted((r.get('cen') or {}).items()) if c.get('jWait')]
        if c0.get('jWait') or waits: bad.append('&lazycells=off left cells waiting: at load %s, %s' % (c0.get('jWait'), waits))
        why = '; &lazycells=off: waiting at load %s' % c0.get('jWait')
    steps = len(r.get('cen') or {})
    return (not bad), ('%d steps clean%s' % (steps, why)) if not bad else '; '.join(bad[:6])

def evaluate(base, cand, scns):
    out = []
    add = lambda aid, ok, d: out.append((aid, bool(ok), d))
    for s in scns:
        r, b = cand.get(s, {}), base.get(s, {})
        if s in APP_ONLY:
            if r.get('fatal'):
                add('F-' + s, False, 'under test: %s' % (r.get('fatal') or '')[:300]); continue
            if s == 'copycols':
                c = r.get('cols') or {}; n = c.get('n', 0); fl = c.get('filled') or []
                add('N-copycols', c.get('same') and c.get('picked') == 7 and c.get('lines') == n + 1 and c.get('head') == 'Done\tDone by\tDone on\tProgress\tDue\tNotes\tV_ID' and (c.get('waited') or 0) > 0 and len(fl) == 7 and all(fl)
                    and c.get('one') == n + 1 and 'leaves the Notes' not in ' '.join(c.get('said') or []) and c.get('noNotes') == 'Done\tDone by\tDone on\tProgress\tDue\tV_ID' and c.get('noNotesSame')
                    and 'Copied 6 columns' in ' '.join(c.get('noNotesSaid') or []) and 'leaves the Notes column out of copies' in ' '.join(c.get('noNotesSaid') or []), json.dumps(c)[:700])
            else:
                g = r.get('big') or {}
                add('N-copybig', any('Preparing 5,200 rows' in x for x in (g.get('shows') or [])) and g.get('lines') == 5201 and (g.get('waited') or 0) > 60000, json.dumps(g)[:420])
            add('E-' + s, not r.get('errors') and not r.get('hookErr') and not r.get('posts'), 'under test %s %s posts %s' % (r.get('errors'), r.get('hookErr'), r.get('posts')))
            ok, why = lcheck(s, r)
            add('L-' + s, ok, why)
            continue
        if r.get('fatal') or b.get('fatal'):
            add('F-' + s, False, 'under test: %s | before: %s' % ((r.get('fatal') or '')[:300], (b.get('fatal') or '')[:300])); continue
        if s == 'latenotes':
            ns = r.get('nsum') or {}
            num = lambda v: ''.join(ch for ch in ((v or {}).get('text') or '') if ch.isdigit())
            want = ns.get('want')
            forced = ns.get('before') is not None and num(ns.get('before')) != want
            right = all(num(ns.get(k)) == want and (ns.get(k) or {}).get('type') == 'count_filled' for k in ('load', 'p2', 'sort'))
            add('N-latenotes', forced and right,
                '%sNotes total %s; just before the counts landed %s, at load %s, page 2 %s, after a sort %s'
                % ('' if forced else 'the race was not forced (no stale total before the counts): ', want,
                   (ns.get('before') or {}).get('text'), (ns.get('load') or {}).get('text'), (ns.get('p2') or {}).get('text'),
                   (ns.get('sort') or {}).get('text')))
            add('E-' + s, not r.get('errors') and not b.get('errors') and not r.get('hookErr') and not r.get('posts'),
                'under test %s %s posts %s | before %s' % (r.get('errors'), r.get('hookErr'), r.get('posts'), b.get('errors')))
            ok, why = lcheck(s, r)
            add('L-' + s, ok, why)
            continue
        fr, fb = r.get('fp', {}), b.get('fp', {})
        bad = [k for k in sorted(set(fr) | set(fb)) if fr.get(k) != fb.get(k)]
        add('D-' + s, not bad, ('identical (%d: %s)' % (len(fr), ' '.join(sorted(fr))[:160])) if not bad else ('DIFFER in %s: %s' % (','.join(bad[:8]), first_diff(fb.get(bad[0]), fr.get(bad[0])))))
        add('E-' + s, not r.get('errors') and not b.get('errors') and not r.get('hookErr') and not r.get('clipErr') and not r.get('missing') and not r.get('posts'),
            'under test %s %s %s %s posts %s | before %s %s' % (r.get('errors'), r.get('hookErr'), r.get('clipErr'), r.get('missing'), r.get('posts'), b.get('errors'), b.get('posts')))
        ok, why = lcheck(s, r)
        add('L-' + s, ok, why)
        if s == 'quiet':
            w = r.get('w') or {}
            add('W-quiet', w.get('off') == 0 and (w.get('shown') or 0) > 0,
                'the pass wrote %s times into rows on screen, %s times into rows off the page %s' % (w.get('shown'), w.get('off'), w.get('offKinds') or ''))
    return out

try:
    cand = {M: read_b(cand_path), FJ: read_b(cand_find_path)}
    bm, bm_from = baseline(cand[M], 'main.js', 'js/main.js', base_mode, None)
    bf, bf_from = baseline(cand[FJ], 'penumbra_find.js', 'js/penumbra_find.js', base_mode if base_mode in ('auto', 'unpatch', 'git') else 'auto', base_find_path)
    base = {M: bm, FJ: bf}
    if control: cand = dict(base)
    print('under test: %s (%s) + %s (%s)%s' % (cand_path, h12(cand[M]), cand_find_path, h12(cand[FJ]), '   (CONTROL: the build before itself)' if control else ''))
    print('before:     main.js %s from %s; penumbra_find.js %s from %s' % (h12(bm), bm_from, h12(bf), bf_from))
    names = [s for s, _ in SCN]
    if scn_arg: names = [s for s in names if s in scn_arg.split(',')]
    if all_mutants or one_mutant:
        ok = bad = 0
        todo = [one_mutant] if one_mutant else list(MUTANTS)
        need = sorted(set(s for m in todo for s in MUTANTS[m][2]))
        bres = run_build(base, [s for s in need if s not in APP_ONLY], "before")
        for m in todo:
            edits, must, scns = MUTANTS[m]
            if m in NEEDS_FIX and any(cand[w].count(o) == 0 for w, o, _ in edits):
                print('  SKIP  mutant %-12s the build under test has no %s' % (m, NEEDS_FIX[m]))
                continue
            res = evaluate(bres, run_build(mutate(cand, m), scns, m), scns)
            red = [a for a, p, _ in res if not p]
            good = (not [x for x in must if x not in red]) if must else (not red)
            ok += good; bad += (not good)
            print('  %s  mutant %-12s %s   [red: %s]' % ('PASS' if good else 'FAIL', m,
                  ('turns %s red' % ' '.join(must)) if must else 'redundant by design: must stay GREEN', ' '.join(red)))
            if verbose or not good:
                for a, p, d in res:
                    if not p: print('        %-16s %s' % (a, d[:400]))
        print('SUMMARY mutants ok=%d bad=%d' % (ok, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        if control: names = [s for s in names if s not in APP_ONLY]
        bres = run_build(base, [s for s in names if s not in APP_ONLY], "before")
        cres = run_build(cand, names, "test")
        res = evaluate(bres, cres, names)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-16s %s' % ('PASS' if passed else 'FAIL', a, d[:500]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            want = [x for x in CONTROL_RED if any(x == a for a, _, _ in res)]
            failed = [a for a in failed if a not in APP_CHECKS]   # the app's own checks: not the control's business
            green = sorted(failed) == sorted(want)
            print('CONTROL: red %s, expected exactly %s' % (' '.join(failed) or 'none', ' '.join(want)))
            print('RESULT: GREEN' if green else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
