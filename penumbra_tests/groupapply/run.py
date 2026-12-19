# =============================================================================
# GROUPAPPLY SUITE (2026-12-17) - a grouping applied from a plain description: js/penumbra_groupapply.js (the
# checks), main.js's window.Penumbra.groupApi (the grouping's own parts) and window.Penumbra.groupings (the lazy
# loader), index.php's PENUMBRA_GROUPAPPLY_ASSETS. The REAL main.js on the pvshade harness with the REAL grouping
# dialog lifted from the index.php under test (the harness's hand-built one taken out), js/penumbra_grouplist.js
# (the List layout) and the pivot builder (pivmenu's mk_harness.lift_builder: Undo draws a replaced pivot again).
# See driver.js. Headless Edge over CDP; stages into %TEMP%\pnb_ga_*; writes nothing to the webroot.
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn a,b]
# (2026-12-18, grprownum) The page also loads js/search_builder.js after main.js, as index.php does (main.js
# getColumnsForGrouping() reads the builder's list when it is there, the table header when not), and has the toolbar's
# Group button (#groupTableBtn), which opens the real dialog. arownum: the '#' row-number column is in neither list.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js',
        'penumbra_colwidths.js', 'penumbra_presets.js', 'penumbra_grouplist.js', 'search_builder.js']
# adesc / acheck / aapply start on the plain table; garound on the harness's grouping by H_GROUP (every level open);
# paround on its saved pivot (H_GROUP > H_GROUP2 down, V_STATUS across, Sum of H_AMT); narrow in an 800px window
SCN = ['adesc', 'acheck', 'aapply', 'garound', 'paround', 'narrow', 'arownum']
CHK = {
    'adesc': ['lazyBefore', 'lazyAfter', 'descOk', 'descCols', 'descChoices', 'descSummaries', 'descLayouts', 'checkNoApply', 'currentNull'],
    'acheck': ['ckNotObj', 'ckUnknownKey', 'ckNoLevels', 'ckEmpty', 'ckTooMany', 'ckUnknownCol', 'ckDup', 'ckNestedDeep', 'ckNestedOuter', 'ckUnique',
               'ckByText', 'ckHour', 'ckByLabel', 'ckTokenStr', 'ckTokenBad', 'ckBinAuto', 'ckBinWidth', 'ckBinStr', 'ckBinWidthBad', 'ckBinEdges',
               'ckWidthEdges', 'ckBinText', 'ckLevelKey', 'ckSplitNone', 'ckSplit', 'ckSumText', 'ckSumLabel', 'ckSumWord', 'ckMinDate', 'ckMaxText',
               'ckModeText', 'ckSumNoField', 'ckSumType', 'ckSortSumNone', 'ckSortDefault', 'ckSortDir', 'ckSortBad', 'ckTopBy', 'ckTopConflict',
               'ckTopN', 'ckTopNone', 'ckTopMin', 'ckExpanded', 'ckExpandedBad', 'ckExpandedReach', 'ckBoard', 'ckLayoutBad', 'ckList', 'ckSummary', 'ckSearchWarn',
               'ckRestricted'],
    'aapply': ['apOk', 'apDrawn', 'apAsk', 'apSummaryText', 'apBusy', 'apUndo', 'apUndoOnce', 'apStale', 'apBuckets', 'apNested', 'apAuto',
               'apPicked', 'apList'],
    'garound': ['rtCurrent', 'rtSame', 'keepSummary', 'keepLevels', 'sortFallback', 'sortLayout', 'undoGroup'],
    'paround': ['pvWarn', 'pvGrouped', 'pvUndo'],
    'narrow': ['narrowList'],
    # (grprownum) the '#' row-number column: never a level or a summary's column (the builder's list, the header's, the
    # dialog's pickers, describe and check); rnGuard = the page has the column and the builder lists it (else nothing is proved)
    'arownum': ['rnGuard', 'rnSbCols', 'rnDescribe', 'rnCheck', 'rnFallback', 'rnDialog'],
}
QS = {}
STATIC = ['S-twin', 'S-asset', 'S-loader']
# (2026-12-18) grpapply is live (0245d81): its checks are old ones now. New: grprownum's (rnGuard holds on live too)
NEW = {'L-arownum-' + c for c in ('rnSbCols', 'rnDescribe', 'rnCheck', 'rnFallback', 'rnDialog')}
MUTANTS = {
    # the checks of a description, one by one
    'm-restrict': ([('main', "                    restricted: b.classList.contains('restrict-grouping'),", "                    restricted: false,")], ['L-acheck-ckRestricted'], ['acheck']),
    'm-keys': ([('mod', "            if (has(o, k) && keys.indexOf(k) < 0) return", "            if (false) return")], ['L-acheck-ckUnknownKey', 'L-acheck-ckLevelKey'], ['acheck']),
    'm-dup': ([('mod', "                if (at[key]) return no(", "                if (false) return no(")], ['L-acheck-ckDup'], ['acheck']),
    'm-nested': ([('mod', "        if (i > 0 && !colOf(flat, base)) return", "        if (false) return")], ['L-acheck-ckNestedDeep'], ['acheck']),
    'm-unique': ([('mod', "        if (outer.indexOf(':') < 0 && !(cur && cur.levels[0] === outer) && A.allUnique(outer)) {", "        if (false) {")], ['L-acheck-ckUnique'], ['acheck']),
    'm-choice': ([('mod', "            return { error: '\"' + by + '\" is not a way to group ' + base + '.' + choicesSay(vars, base) };", "            return { token: base, base: base };")],
                 ['L-acheck-ckByText', 'L-acheck-ckHour'], ['acheck']),
    'm-token': ([('mod', "            else return { error: '\"' + tok.slice(String(base).length + 1) + '\" is not a way to group '", "            else return { token: tok, base: base }; return { error: '\"' + tok.slice(String(base).length + 1) + '\" is not a way to group '")],
                ['L-acheck-ckTokenBad'], ['acheck']),
    'm-binown': ([('mod', "            if (!A.binsOwn(base)) return", "            if (false) return")], ['L-acheck-ckBinText'], ['acheck']),
    'm-number': ([('mod', "                if (!nestedF && NUMBER_TYPES.indexOf(t) >= 0 && !A.numeric(fc)) return", "                if (false) return")], ['L-acheck-ckSumText'], ['acheck']),
    'm-minmax': ([('mod', "DATE_TYPES.indexOf(t) >= 0 && !A.numeric(fc) && A.dateGran(fc) < 0 && !A.journalDate(fc)) return", "DATE_TYPES.indexOf(t) >= 0 && !A.numeric(fc)) return")],
                 ['L-acheck-ckMinDate'], ['acheck']),
    'm-sortsum': ([('mod', "            if (sortGiven || topBy) return no('Sorting by the summary needs a summary", "            if (false) return no('Sorting by the summary needs a summary")],
                  ['L-acheck-ckSortSumNone'], ['acheck']),
    'm-topby': ([('mod', "                    if (!sortGiven) sort = { key: topBy, dir: topBy === 'label' ? 'asc' : 'desc' };\n", "")], ['L-acheck-ckTopBy', 'L-aapply-apOk'], ['acheck', 'aapply']),
    'm-split': ([('mod', "if (d && (split === d.id || split === d.ch || split.trim().toLowerCase() === String(d.sym).toLowerCase())) return", "if (d && (split === d.id || split === d.ch)) return")],
                ['L-acheck-ckSplit'], ['acheck']),
    'm-width': ([('mod', ": (st.width < 900 ? 'The list layout needs a window at least 900 pixels wide' : '');", ": '';")], ['L-narrow-narrowList'], ['narrow']),
    'm-reach': ([('mod', "        if (depth > 0 && depth < 3 && depth > reach) depth = reach;", "")], ['L-acheck-ckExpandedReach', 'L-aapply-apNested'], ['acheck', 'aapply']),
    # what is left out is kept from the grouping on screen
    'm-keep': ([('mod', "        var cur = A.snapshot(), cols = A.columns(),", "        var cur = null, cols = A.columns(),")], ['L-garound-keepSummary'], ['garound']),
    # applying: the wait, the listener, the two steps, the layout
    'm-wait': ([('mod', "            try { A.apply(s, auto); } catch (e) { return done({ error: 'The grouping could not be applied: ' + ((e && e.message) || e) }); }\n",
                 "            try { A.apply(s, auto); } catch (e) { return done({ error: 'The grouping could not be applied: ' + ((e && e.message) || e) }); }\n            return done({ ok: true });\n")],
               ['L-aapply-apOk'], ['aapply']),
    'm-listen': ([('mod', "            $(document).on('penumbra:stepComplete', onStep);\n            try { A.apply(s, auto); }", "            try { A.apply(s, auto); } finally { $(document).on('penumbra:stepComplete', onStep); }\n            try { }")],
                 ['L-aapply-apList'], ['aapply']),
    'm-twostep': ([('mod', "        if (now && now.sort !== s.sort && lay(now.layout) !== lay(s.layout)) {", "        if (false) {")], ['L-garound-sortLayout'], ['garound']),
    'm-chosen': ([('mod', "            if (c.picked) A.setChosen(true);\n", "")], ['L-aapply-apPicked'], ['aapply']),
    'm-auto': ([('mod', "        var auto = !picked && !(cur && st.chosen);", "        var auto = false;")], ['L-aapply-apAuto'], ['aapply']),
    'm-busy': ([('mod', "        if (st.busy) return Promise.resolve(no('Penumbra is busy: try again when it is done.'));\n        var P = window.Penumbra.pivotApi", "        var P = window.Penumbra.pivotApi")],
               ['L-aapply-apBusy'], ['aapply']),
    # Undo: stale refused, back to the grouping, the pivot, the table
    'm-stale': ([('mod', "        if (A.sig() !== me.sig) { last = null;", "        if (!A.state().grouped) { last = null;")], ['L-aapply-apStale'], ['aapply']),
    'm-undogroup': ([('mod', "        var before = now ? { group: now, chosen: st.chosen } :", "        var before = now ? {} :")], ['L-garound-undoGroup'], ['garound']),
    'm-undopivot': ([('mod', ": ((st.pivot && P) ? { pivot: P.settings() } : {});", ": {};")], ['L-paround-pvUndo'], ['paround']),
    'm-remove': ([('main', "            remove: function () { removeGrouping(); }", "            remove: function () { }")], ['L-aapply-apUndo'], ['aapply']),
    'm-pvwarn': ([('mod', "        if (st.pivot) warn.push(", "        if (false) warn.push(")], ['L-paround-pvWarn'], ['paround']),
    # (grprownum) the '#' row-number column back in the builder's list, then in the header's
    'm-rownum-sb': ([('main', "            ['visible', 'hidden'].forEach(function (k) { result[k] = (result[k] || []).filter(function (n) { return String(n) !== '#'; }); });\n", "")],
                    ['L-arownum-rnSbCols', 'L-arownum-rnDescribe', 'L-arownum-rnCheck', 'L-arownum-rnDialog'], ['arownum']),
    'm-rownum-fb': ([('main', "            if (name === '#') return;   // (grprownum) the row-number column, as above\n", "")], ['L-arownum-rnFallback'], ['arownum']),
    # the twin, the loader, the asset line
    'm-twin': ([('mod', "    var NUMBER_TYPES = ['sum', 'avg', 'median', 'range', 'stddev'];", "    var NUMBER_TYPES = ['sum', 'avg', 'median', 'stddev'];")], ['S-twin'], []),
    'm-lazy': ([('main', "                    var src = (window.PENUMBRA_GROUPAPPLY_ASSETS && window.PENUMBRA_GROUPAPPLY_ASSETS.js) || 'js/penumbra_groupapply.js';",
                 "                    var src = 'js/penumbra_groupapply.js';")], ['L-adesc-lazyAfter', 'S-loader'], ['adesc']),
    'm-asset': ([('index', "    window.PENUMBRA_GROUPAPPLY_ASSETS = {\n", "    window.PENUMBRA_GROUPAPPLY_ASSETS_OFF = {\n")], ['S-asset'], []),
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
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_groupapply.js'), 'css': os.path.join('css', 'main.css'), 'index': 'index.php'}
cand = {k: pick(v) for k, v in RELS.items()}
if control: cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
def read_b(p):
    if not os.path.exists(p): return ''   # the control run: the module is not live yet
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        hit = None
        for o, n in ((old, new), (old.replace('\n', '\r\n'), new.replace('\n', '\r\n'))):
            if t[f].count(o) == 1: hit = (o, n); break
        if not hit: raise SystemExit("mutant '%s': %s anchor not found once: %r" % (name, f, old[:90]))
        t[f] = t[f].replace(hit[0], hit[1])
    return t

def static_checks(texts):
    out = []
    # S-twin: the module's number and date summaries are main.js PENUMBRA_SUMMARY_TYPES' numeric ones (formula aside)
    reg = re.search(r"const PENUMBRA_SUMMARY_TYPES = \{(.*?)\n    \};", texts['main'], re.S)
    num, dat = [], []
    if reg:
        for m in re.finditer(r"^\s*(\w+):\s*\{([^}]*)\}", reg.group(1), re.M):
            k, body = m.group(1), m.group(2)
            if k == 'formula' or not re.search(r"numeric:\s*true", body): continue
            (dat if re.search(r"dateAware:\s*true", body) else num).append(k)
    a = re.search(r"var NUMBER_TYPES = \[([^\]]*)\];", texts['mod'])
    b = re.search(r"var DATE_TYPES = \[([^\]]*)\];", texts['mod'])
    norm = lambda g: [x.strip().strip("'\"") for x in g.split(',') if x.strip()]
    tw = bool(reg and a and b and num and sorted(norm(a.group(1))) == sorted(num) and sorted(norm(b.group(1))) == sorted(dat))
    out.append(('S-twin', tw, 'main %s / %s, module %s / %s' % (num, dat, a and norm(a.group(1)), b and norm(b.group(1)))))
    want = ("    window.PENUMBRA_GROUPAPPLY_ASSETS = {\n"
            "      js: 'js/penumbra_groupapply.js?v=<?php echo filemtime('js/penumbra_groupapply.js'); ?>'\n"
            "    };\n")
    idx = texts['index'].replace('\r\n', '\n')
    tel = idx.find('<?php /* --- CLIENT ERROR TELEMETRY')
    out.append(('S-asset', idx.count(want) == 1 and 0 <= idx.index(want) < tel if idx.count(want) == 1 else False, 'the asset line x%d' % idx.count(want)))
    ld = "var src = (window.PENUMBRA_GROUPAPPLY_ASSETS && window.PENUMBRA_GROUPAPPLY_ASSETS.js) || 'js/penumbra_groupapply.js';"
    out.append(('S-loader', texts['main'].count(ld) == 1, 'the loader line x%d' % texts['main'].count(ld)))
    return out

sys.path.insert(0, os.path.join(TESTS, 'pivmenu'))
import mk_harness as pm
# index.php's grouping dialog, as the page gives it: its PHP comments out, the admin-only Snippet button kept
def lift_grouping(index_src):
    s = index_src.replace('\r\n', '\n')
    start = '<div id="groupingLightbox" class="help-lightbox">'
    i = s.find(start)
    if i < 0: raise SystemExit('lift: the grouping dialog not found in index.php')
    j = s.find('\n</div>\n', i)
    if j < 0: raise SystemExit('lift: the grouping dialog has no end')
    b = s[i:j + 7]
    b = re.sub(r'<\?php\s*/\*.*?\*/\s*\?>', '', b, flags=re.S)
    b = b.replace('<?php if ($isAdmin): ?>', '').replace('<?php endif; ?>', '')
    if '<?' in b:
        k = b.index('<?')
        raise SystemExit('lift: PHP left in the grouping dialog: %r' % b[k:k + 120])
    for need in ('id="groupAggType"', 'id="groupDialogErr"', 'id="confirmGroupingBtn"', 'id="groupStartDepth"', 'id="groupLimitMinRows"'):
        if need not in b: raise SystemExit('lift: %s missing from the grouping dialog' % need)
    return b.replace(start, '<div id="groupingLightbox" class="help-lightbox" style="display:none">', 1)
def build_page(index_src):
    src = open(pm.PVSHADE, encoding='utf-8').read()
    def rep(old, new):
        nonlocal src
        if src.count(old) != 1: raise SystemExit('page anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)
    rep('<table id="pivot-agg-table"><thead><tr><th class="pat-opt"></th></tr></thead><tbody id="pivot-agg-table-body"></tbody></table>\n',
        '<button id="pivotBtn" type="button">Pivot</button>\n'
        # (grprownum) index.php's toolbar Group button: main.js opens the grouping dialog from it
        + '<button id="groupTableBtn" type="button">Group</button>\n'
        # index.php's own way back to the table (a grouping over a pivot leaves it through this); not on the pvshade page
        + '<button id="exitPivotModeBtn" class="themed-link-button" style="display: none;">Restore Transaction List</button>\n'
        + pm.lift_builder(index_src) + '\n')
    # the real grouping dialog in place of the hand-built one
    a = src.find("<!-- The grouping dialog's fields (hand-built, as in the groupmode harness). -->")
    z = src.find('<div id="settingsPanelOverlay"></div>')
    if a < 0 or z < a: raise SystemExit('page anchor: the hand-built grouping dialog')
    src = src[:a] + lift_grouping(index_src) + '\n' + src[z:]
    rep('<script src="help_stub.js"></script>\n', '<script src="penumbra_tiles.js"></script>\n<script src="help_stub.js"></script>\n')
    # index.php's asset line, as the page gives it (S-asset checks the real one); the List layout after main.js, as
    # index.php's deferred scripts run
    rep('<script src="main_hc.js"></script>\n', '<script>window.PENUMBRA_GROUPAPPLY_ASSETS = { js: "penumbra_groupapply.js?v=1" };</script>\n<script src="main_hc.js"></script>\n<script src="search_builder.js"></script>\n'
        + '<link rel="stylesheet" href="penumbra_grouplist.css">\n<script src="penumbra_grouplist.js"></script>\n')
    return src

stage = tempfile.mkdtemp(prefix='pnb_ga_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
# (grprownum) help_content.php's answer holds #searchHelpLightbox, as the real one does (colmenu's stub): an empty one
# reads as a sign-in page, and handleSessionExpiredError fades the grouping dialog out as it opens
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "<div id=\\"searchHelpLightbox\\"></div>";\n')
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

def run_page(path):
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
        call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (hp, path)})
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

def write_stage(texts):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    w('harness.html', build_page(texts['index']))
    w('main_hc.js', hook(texts['main']))
    w('main.css', texts['css'])
    w('penumbra_groupapply.js', texts['mod'])

FULL = bool(os.environ.get('PNB_INFO'))
def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, QS.get(s, '')))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400]))
            if not r.get('chk'): continue   # nothing reached: the page never ran its scenario
        else:
            out.append(('E-' + s, not r.get('errors'), 'errors %s' % r.get('errors')))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c, 'not reached' if r.get('fatal') else None)
            inf = r.get('info', {}).get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(inf)[:None if FULL else 700]) if (v is not True or FULL) else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in ([one_mutant] if one_mutant else list(MUTANTS)):
            edits, must, scns = MUTANTS[m]
            mt = mutate(texts, m)
            write_stage(mt)
            res = static_checks(mt) + run_browser(scns)
            red = [a for a, p, _ in res if not p]
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-12s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = static_checks(texts) + run_browser(SCN)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-28s %s' % ('PASS' if passed else 'FAIL', a, d if FULL else d[:700]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            green_new = [a for a, passed, _ in res if passed and a in NEW]
            red_old = [a for a, passed, _ in res if not passed and a not in NEW and not a.startswith('F-') and not a.startswith('E-')]
            print('CONTROL: new checks green on live (unexpected): %s' % (' '.join(green_new) or 'none'))
            print('CONTROL: old checks red on live (unexpected): %s' % (' '.join(red_old) or 'none'))
            print('RESULT: GREEN' if not green_new and not red_old else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    try: edge.kill()
    except Exception: pass
    try: srv.kill()
    except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
