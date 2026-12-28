# =============================================================================
# SCRATCHROWS SUITE (2026-10-13) - pasted rows in a live report's view
#
# Anyone viewing a report adds pasted cells to THIS view (status bar Data card;
# admins also from the Ctrl+V dialog). The rows join the report's own by a REPLAY
# of the last query answer (no second query.php request), are marked (tint, a
# Data line, "_with_pasted_rows" file names), dropped by any other run (notice:
# Add them back), refused for snapshots / emails, and their row controls inert.
#   harness.html (mk_harness.py, from pasteimp's) + driver.js: the REAL main.js
#   against a stubbed query.php                                 L-<scn>-<check>, E-<scn>
#
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--only SCN,SCN]
# Headless Edge over CDP; stages into %TEMP%\pnb_sc_*; writes nothing to the webroot.
# =============================================================================
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_daybox.js']
SCN = ['add', 'rerun', 'remove', 'more', 'guard', 'nomatch', 'xss', 'adminview', 'stale', 'drop', 'dropadmin', 'gview', 'pview',
       # (2026-12-04, impfix7) #1 rows a failed / stopped / overtaken run dropped, an add whose request failed or errored;
       # #2 the report's own rows type its columns, a typed amount is written like its money column
       'failrun', 'stoprun', 'abortrun', 'failadd', 'erradd', 'money',
       'armark']   # (2026-12-06, viewermark) the editors' "hidden from viewers" marker on Add rows
CHK = {
    'add': ['cardButton', 'dialog', 'plan', 'goLabel', 'noRequery', 'rows', 'tinted', 'values', 'number', 'cellText', 'stamp', 'cardSection', 'filename', 'srMark'],
    'rerun': ['requeried', 'dropped', 'stampGone', 'fnameBack', 'offer', 'readded', 'readdNoQuery'],
    'remove': ['removed', 'noRequery', 'noOffer', 'stampGone'],
    'more': ['five', 'stamp5'],
    'guard': ['emailBlocked', 'snapBlocked', 'rowCtl', 'realRowOk', 'afterRemove', 'ariaDisabled'],
    'nomatch': ['refused', 'oneLine', 'blankRows', 'escCloses'],
    'xss': ['noScript', 'noHtml', 'noJson'],
    'adminview': ['offered', 'goLabel', 'planShown', 'added'],
    'stale': ['swallowed', 'notCarried'],
    'drop': ['overlaySays', 'preview', 'noImport', 'viewOnly', 'added', 'dropWhileOpen'],
    'dropadmin': ['overlayImport', 'dialogNew', 'imported'],
    'gview': ['rowsTinted', 'headerMarked', 'otherClean'],
    'pview': ['cellMarked', 'otherClean', 'rowEdge', 'footMarked', 'cleanAfterRemove', 'cellLabel'],
    # (impfix7)
    'failrun': ['noNoticeInView', 'failNotice', 'once', 'cardOffer', 'readded'],
    'stoprun': ['stopNotice', 'once', 'cardOffer', 'readded'],
    'abortrun': ['abortNotice', 'once', 'cardOffer', 'readded'],
    'failadd': ['notAdded', 'cardOffer', 'readded'],
    'erradd': ['notAdded', 'cardOffer', 'readded'],
    'money': ['planWarns', 'written', 'typesKept', 'totalMoney'],
    # (2026-12-06, viewermark) View Options > Add Rows off: the Data card's button and the dialog's "Added to this view only"
    'armark': ['plainOn', 'offMarks', 'redrawMarked', 'dialogMarked', 'onClears', 'dialogPlain', 'readerPlain', 'readerNoButton'],
}
MUTANTS = {
    'noreplay': ([('main',
                   '        if (!fresh || _pnbScratchPending.ask || !last || last.key !== _pnbScratchKey(post)) return $.ajax;   // (rowsave) ask: the last answer is from before a record was saved\r\n',
                   '        return $.ajax;\r\n')],
                 ['L-add-noRequery', 'L-remove-noRequery'], ['add', 'remove']),
    'keeponrerun': ([('main', "        var arm = _pnbScratchPending, was = _pnbScratch;\r\n",
                      "        var arm = _pnbScratchPending || (_pnbScratch && { rows: _pnbScratch.rows, cols: _pnbScratch.cols, at: _pnbScratch.at }), was = _pnbScratch;\r\n")],
                    ['L-rerun-dropped'], ['rerun']),
    'noexpire': ([('main', "        var fresh = !!_pnbScratchArm && Date.now() - _pnbScratchArmAt < 15000, last = _pnbScratchLast;\r\n",
                   "        var fresh = !!_pnbScratchArm, last = _pnbScratchLast;\r\n")], ['L-stale-notCarried'], ['stale']),
    'notint': ([('main', "                                tr.className = 'pnb-scratch-row';\r\n", "")],
               ['L-add-tinted'], ['add']),
    'nostamp': ([('main', "        $('#importTimestamps').append('<div class=\"import-ts-line pnb-scratch-ts\"", "        $('#nowhere').append('<div class=\"import-ts-line pnb-scratch-ts\"")],
                ['L-add-stamp', 'L-add-cardSection'], ['add']),
    'nofname': ([('main', "        if (_pnbScratchOn()) sanitized += '_with_added_rows';\r\n", "")], ['L-add-filename'], ['add']),
    'noemailguard': ([('main', "        else if (t.closest('#sendEmailBtn')) what = 'An email';\r\n", "")], ['L-guard-emailBlocked'], ['guard']),
    'norowguard': ([('main', "        if (t.closest('tr.pnb-scratch-row') && t.closest(", "        if (false && t.closest(")], ['L-guard-rowCtl'], ['guard']),
    'nonumber': ([('main', "                if (last.numeric[m[1]] && v.trim() !== '') {\r\n", "                if (false) {\r\n")], ['L-add-number', 'L-add-plan'], ['add']),
    'nomarker': ([('main', "                v = (v == null) ? '' : String(v).replace(/@@(?=JSON|HTML)/gi, '');   // text, never markup\r\n",
                   "                v = (v == null) ? '' : String(v);\r\n")], ['L-xss-noHtml', 'L-xss-noJson'], ['xss']),
    'noescape': ([('main', "                if (typeof v === 'string') v = escapeHtml(v);\r\n", "")], ['L-xss-noScript', 'L-xss-noHtml'], ['xss']),
    'nolabel': ([('main',
                  '            var i = (_hUp in up) ? up[_hUp] : byNorm[_pnbScratchNorm(h)];   // (impfix4 #6) the exact name first\r\n',
                  '            var i = (_hUp in up) ? up[_hUp] : byNorm[String(h).toUpperCase()];   // (impfix4 #6) the exact name first\r\n'),
                 ('main', '            var target = reportUp[_hUp] ? _hUp : byNorm[_pnbScratchNorm(h)];\r\n', '            var target = reportUp[_hUp] ? _hUp : byNorm[String(h).toUpperCase()];\r\n')],
                ['L-add-plan', 'L-add-values', 'L-add-cellText'], ['add']),   # (2026-12-26, faultfix2) rowsgrid: the grid matches the typed names itself, before the plan does, so there are two places
    'noreaddoffer': ([('main', "                var same = _pnbScratchLast && _pnbScratchLast.qt === was.qt;\r\n", "                var same = false;\r\n")],
                     ['L-rerun-offer', 'L-rerun-readded'], ['rerun']),
    'replacenotadd': ([('main',
                        '            _pnbScratchRun({ rows: have ? have.rows.concat(plan.rows) : plan.rows, cols: cols, at: _scNow, ask: askV,\r\n'
                        '                batches: (have ? _pnbScratchBatches(have) : []).concat([{ at: _scNow, n: plan.rows.length }]) });\r\n',
                        '            _pnbScratchRun({ rows: plan.rows, cols: cols, at: _scNow, ask: askV,\r\n'
                        '                batches: [{ at: _scNow, n: plan.rows.length }] });\r\n')], ['L-more-five', 'L-more-stamp5'], ['more']),   # (2026-12-26, faultfix2) addrowsopt: each paste is a batch of its own
    'noesc': ([('main',
                "window.PenumbraRowSave.esc()) return;   // (rowsave) a lookup's open list closes first\r\n            _pnbPasteCloseAsk();\r\n",
                "window.PenumbraRowSave.esc()) return;   // (rowsave) a lookup's open list closes first\r\n")],
              ['L-nomatch-escCloses'], ['nomatch']),
    # (addrows) a drop goes through the dialog, never straight into an import
    'dropnoroute': ([('main',
                      '            // type ..."): a dropped .pdf or .xlsm faded the overlay and nothing more.\r\n            processImportFile(file);\r\n',
                      '            // type ..."): a dropped .pdf or .xlsm faded the overlay and nothing more.\r\n            processImportFile(file, importFileData);\r\n')],
                    ['L-drop-preview', 'L-drop-noImport', 'L-drop-viewOnly', 'L-drop-added', 'L-drop-dropWhileOpen'], ['drop']),
    'dropsinkignored': ([('main', "        var sink = (typeof onRows === 'function') ? onRows : _pnbRowsFromFile;\r\n", "        var sink = importFileData;\r\n")],
                        ['L-drop-preview', 'L-drop-noImport'], ['drop']),
    # (addrows) a drop while a dialog is up is not the page's
    'dropopen': ([('main', '        for (var di = 0; di < dlgs.length; di++) {\r\n            if (!_pnbUiShown(dlgs[di])) continue;', '        for (var di = 0; di < dlgs.length; di++) {\r\n            if (true) continue;')],
                 ['L-drop-dropWhileOpen'], ['drop']),
    # (addrows) a viewer's drop offers this view alone
    'dropviewer': ([('main', "        if (typeof penumbra_vars === 'undefined' || !penumbra_vars || !(penumbra_vars.isGlobalAdmin || penumbra_vars.importGrant)) return [];\r\n", "")],
                   ['L-drop-viewOnly'], ['drop']),
    'dropoverlaytext': ([('main', "                $msg.text(_pnbPasteCanCreate() ? $msg.attr('data-import-text')\r\n", "                $msg.text(true ? $msg.attr('data-import-text')\r\n")],
                        ['L-drop-overlaySays'], ['drop']),
    'nogrouptint': ([('main', "                    newRow.className = 'pnb-scratch-row';\r\n", "")],
                    ['L-gview-rowsTinted', 'L-gview-headerMarked'], ['gview']),
    'nopvnote': ([('main', "            if (_scSet && _scSet.has(rowDataMap)) _pnbScratchPvNote(rowKey, colKey);\r\n", "")],
                 ['L-pview-cellMarked', 'L-pview-rowEdge', 'L-pview-footMarked'], ['pview']),
    'pvmarkall': ([('main', "        return pv[kind][key] ? ' data-pnb-scratch=\"\"' : '';\r\n", "        return ' data-pnb-scratch=\"\"';\r\n")],
                  ['L-pview-otherClean', 'L-pview-rowEdge'], ['pview']),
    'pvnoreset': ([('main', "        _pnbScratchPv = { any: false, rows: Object.create(null), cells: Object.create(null), sub: Object.create(null), cols: Object.create(null) };\r\n",
                   "        if (!_pnbScratchPv.rows) _pnbScratchPv = { any: false, rows: Object.create(null), cells: Object.create(null), sub: Object.create(null), cols: Object.create(null) };\r\n")],
                  ['L-pview-cleanAfterRemove'], ['pview']),
    'noviewradio': ([('main', "            (canView ? '<label' + (viewUh ? ", "            (false ? '<label' + (viewUh ? ")],   # (2026-12-06, viewermark) re-anchored
                    ['L-adminview-offered'], ['adminview']),
    # WCAG Moderate fixes (2026-10-15): the hidden names and aria-disabled
    'nosrmark': ([('main', "                            if (rowIndex >= _pnbScratchFrom) tdRowNum.appendChild(_pnbScratchMark(_pnbScratchRowLabel(rowIndex - _pnbScratchFrom)));\r\n", "")], ['L-add-srMark'], ['add']),
    'nopvlabel': ([('main', "        if (_pnbScratchPv.any) html = _pnbScratchPvLabel(html);\r\n", "")], ['L-pview-cellLabel'], ['pview']),
    # (2026-12-06, viewermark) the marker: the button left out of the refresh pass; the box's toggle not running it; a redrawn
    # card not re-marked; the dialog's choice plain; a name with no aria-label to carry the suffix; painted for a reader
    'ar-pass': ([('main',
                  "        if ($rowsCb.length) penumbraMarkUserHidden($(document.querySelectorAll('#sbDataPop .pnb-scratch-open')), !$rowsCb.is(':checked') && !(window.PenumbraRowSave && window.PenumbraRowSave.forReaders()));   // (rowsave) readers keep it for a script of theirs\r\n",
                  '')], ['L-armark-offMarks', 'L-armark-redrawMarked'], ['armark']),
    'ar-redraw': ([('main', "            // watches #resultCount / the timestamps, not these chips.\r\n            penumbraRefreshUserHiddenMarkers();\r\n", "")], ['L-armark-redrawMarked'], ['armark']),
    'ar-aria': ([('main', "class=\"themed-link-button pnb-scratch-open\" aria-label=\"' + _arLab + '\">'", "class=\"themed-link-button pnb-scratch-open\">'")], ['L-armark-plainOn', 'L-armark-offMarks'], ['armark']),
    'ar-toggle': ([('main', "                window._penumbraHideAddRows = !isChecked;\r\n                penumbraRefreshUserHiddenMarkers();\r\n", "                window._penumbraHideAddRows = !isChecked;\r\n")], ['L-armark-offMarks'], ['armark']),
    'ar-dialog': ([('main', "var viewUh = canView && _pnbUserHiddenFor('addrows');", "var viewUh = false;")], ['L-armark-dialogMarked'], ['armark']),
    'ar-reader': ([('main', "        if (!id || !penumbra_vars.isAdmin || isNoAdmView) return false;\r\n", "        if (!id) return false;\r\n"),
                   ('main', "        // either case.\r\n        if (!penumbra_vars.isAdmin || isNoAdmView) return;\r\n        Object.keys(PNB_USER_HIDDEN_TARGETS)", "        // either case.\r\n        Object.keys(PNB_USER_HIDDEN_TARGETS)")], ['L-armark-readerPlain'], ['armark']),
    'ar-css': ([('css', "label.pnb-grp-show.pnb-user-hidden,\n#pnbRowsDest label.pnb-user-hidden {", "label.pnb-grp-show.pnb-user-hidden {")], ['L-armark-dialogMarked'], ['armark']),
    'noinert': ([('main', "            if (_pnbScratch && !_pnbScratchInertT) _pnbScratchInertT = setTimeout(_pnbScratchInert, 60);\r\n", "")], ['L-guard-ariaDisabled'], ['guard']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
only = opt('--only', None)   # (impfix7) a comma list of scenarios: run just those
if only:
    SCN = [s for s in only.split(',') if s]
    for s in SCN:
        if s not in CHK: raise SystemExit('unknown scenario %s' % s)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
cand = {'main': pick(os.path.join('js', 'main.js'))}
css_main = pick(os.path.join('css', 'main.css'))
if control: cand = {'main': os.path.join(APP, 'js', 'main.js')}; css_main = os.path.join(APP, 'css', 'main.css')
cand['css'] = css_main   # (2026-12-06, viewermark) a mutant can change the stylesheet too
def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    h = '\r\n;try { window.__HC = {}; } catch (e) { window.__HC_ERR = String(e); }\r\n'
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    tail = '\r\ntry { window.__HC_FN = getReportFilename; } catch (e) { window.__HC_ERR2 = String(e); }\r\n'
    out = out[:j] + tail + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    out = out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
    md = '                    data = _pnbScratchMerge(data);\r\n'
    if out.count(md) == 1:   # (absent in --control: the live build has no merge)
        out = out.replace(md, md + '                    window.__HC_DATA = data;\r\n')
    return out
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_sc_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(css_main, os.path.join(stage, 'main.css'))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
for f in ('harness.html', 'driver.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

def run_page(scn):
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
        call('Network.enable'); call('Network.setCacheDisabled', {'cacheDisabled': True})
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html?scn=%s' % (hp, scn))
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

def run_browser(texts, scns):
    open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(texts['main']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'main.css'), 'wb').write(texts['css'].encode('utf-8', 'surrogateescape'))
    out = []
    for s in scns:
        r = run_page(s)
        if r.get('fatal') and not r.get('chk'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400])); continue
        out.append(('E-' + s, not r.get('errors') and not r.get('hookErr') and not r.get('fatal'),
                    'errors %s %s %s' % (r.get('errors'), r.get('hookErr'), (r.get('fatal') or '')[:300])))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(r.get('info'))[:2000]) if v is not True else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('candidate: %s  css: %s' % (json.dumps(cand), css_main))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in ([one_mutant] if one_mutant else list(MUTANTS)):
            edits, must, scns = MUTANTS[m]
            t = mutate(texts, m)
            res = run_browser(t, scns)
            red = [a for a, p, _ in res if not p]
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-15s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        res = run_browser(texts, SCN)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-30s %s' % ('PASS' if passed else 'FAIL', a, d[:2000]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            # without the change nothing exists to drive: every L-check must be red
            held = [a for a, passed, _ in res if passed and a.startswith('L-')]
            print('CONTROL: %d checks red (expected); checks that hold WITHOUT the change: %s' % (f, ' '.join(held) or 'none'))
            print('RESULT: GREEN' if not held and f > 0 else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
