# =============================================================================
# PIVOTAPPLY SUITE (2026-12-17) - a pivot drawn from a plain description: js/penumbra_pivotapply.js (the checks),
# main.js's window.Penumbra.pivotApi (the pivot's own parts) and window.Penumbra.pivots (the lazy loader), index.php's
# PENUMBRA_PIVOTAPPLY_ASSETS. The REAL main.js on the pvshade harness with the pivot builder lifted from the index.php
# under test (pivmenu's mk_harness.lift_builder), so a draw runs the builder's own Generate. See driver.js.
# Headless Edge over CDP; stages into %TEMP%\pnb_pa_*; writes nothing to the webroot.
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn a,b]
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js', 'penumbra_colwidths.js', 'penumbra_presets.js']
# apdesc / apcheck / apdraw start on the plain table; paround on the harness's saved pivot (H_GROUP > H_GROUP2 down,
# V_STATUS across, Sum of H_AMT labelled Amt, frozen 2); gapply on a grouping by H_GROUP
SCN = ['apdesc', 'apcheck', 'apdraw', 'paround', 'gapply']
CHK = {
    'apdesc': ['lazyBefore', 'lazyAfter', 'descOk', 'descCols', 'descSplits', 'descValues', 'descReads', 'checkDraws', 'currentNull'],
    'apcheck': ['ckUnknownCol', 'ckHour', 'ckDow', 'ckByLabel', 'ckDateOnText', 'ckBinText', 'ckBinNum', 'ckBinsEdges', 'ckBinWidth',
                'ckSumText', 'ckSumNum', 'ckDerivedFirst', 'ckDerivedAfter', 'ckCountDefault', 'ckDup', 'ckUnknownKey', 'ckWavg',
                'ckTopBy', 'ckTopWithin', 'ckGrandOff', 'ckFilter', 'ckDelim', 'ckActive', 'ckOptions', 'ckRestricted', 'ckLabel'],
    'apdraw': ['drOk', 'drSummary', 'drCount', 'drBuilder', 'drUndo', 'drUndoOnce', 'drUndoPivot', 'drBusy', 'drUndoStale', 'drRefused'],
    'paround': ['rtCurrent', 'rtSame', 'keepSort', 'carryLook', 'carryTop', 'dropTop', 'topDrawn', 'grandOff'],
    'gapply': ['grWarn', 'grUndo'],
}
QS = {}
STATIC = ['S-twin', 'S-asset', 'S-loader']
# a new suite: every check is new (the control run on live, where none of it exists, must turn every one red)
NEW = set(STATIC) | {'L-%s-%s' % (s, c) for s in CHK for c in CHK[s]}
MUTANTS = {
    # the checks of a description, one by one
    'm-gran': ([('mod', "                if (def.minGran > g) return { error:", "                if (false) return { error:")], ['L-apcheck-ckHour'], ['apcheck']),
    'm-num': ([('mod', "                if (needsNumber(type) && !A.numeric(col)) return", "                if (false && !A.numeric(col)) return")], ['L-apcheck-ckSumText'], ['apcheck']),
    'm-base': ([('mod', "                if (!baseSeen) return { error: 'Value ' + n + ' (' + name + ') works from a value above it", "                if (false) return { error: 'Value ' + n + ' (' + name + ') works from a value above it")], ['L-apcheck-ckDerivedFirst'], ['apcheck']),
    'm-dup': ([('mod', "            if (seen[f.token]) return no(", "            if (false) return no(")], ['L-apcheck-ckDup'], ['apcheck']),
    'm-keys': ([('mod', "            if (has(o, k) && keys.indexOf(k) < 0) return", "            if (false) return")], ['L-apcheck-ckUnknownKey'], ['apcheck']),
    'm-restrict': ([('main', "                restricted: b.classList.contains('restrict-pivot'),", "                restricted: false,")], ['L-apcheck-ckRestricted'], ['apcheck']),
    'm-scope': ([('mod', "            if (R.slice(0, -1).indexOf(f.token) < 0) return { error: 'Top N ranks within", "            if (R.indexOf(f.token) < 0) return { error: 'Top N ranks within")], ['L-apcheck-ckTopWithin'], ['apcheck']),
    'm-rank': ([('mod', "        if (RANKABLE.indexOf(tok) < 0) return { error: 'Top N cannot rank by '", "        if (false) return { error: 'Top N cannot rank by '")], ['L-apcheck-ckTopBy'], ['apcheck']),
    'm-delim': ([('mod', "            if (A.delims(base).indexOf(delim) < 0) return", "            if (false) return")], ['L-apcheck-ckDelim'], ['apcheck']),
    'm-count': ([('mod', "                    col = countCol;   // a Count counts every row", "                    col = null;   // a Count counts every row")], ['L-apcheck-ckCountDefault'], ['apcheck']),
    'm-filter': ([('main', "            return Array.isArray(p) ? p.length > 0 : !!p;", "            return !!p;")], ['L-apcheck-ckFilter'], ['apcheck']),
    'm-gtoff': ([('mod', "            s.totalRowAggs = [];\n", "            s.totalRowAggs = null;\n")], ['L-apcheck-ckGrandOff', 'L-paround-grandOff'], ['apcheck', 'paround']),
    # drawing: the wait, the builder's refusal, Undo
    'm-wait': ([('mod', "        return waitDrawn(A, settings, sig0).then(function (w) {", "        return Promise.resolve({ ok: true }).then(function (w) {")], ['L-apdraw-drOk'], ['apdraw']),
    'm-passback': ([('main', "        error: function () { return String($('#pivotErrorBox').text() || '').trim(); },", "        error: function () { return ''; },")], ['L-apdraw-drRefused'], ['apdraw']),
    'm-stale': ([('mod', "        if (!A.state().pivot || A.sig() !== me.sig) {", "        if (!A.state().pivot) {")], ['L-apdraw-drUndoStale'], ['apdraw']),
    'm-exit': ([('main', "        exit: function () { if ($('#pivot-output-container').is(':visible')) $('#exitPivotModeBtn').trigger('click'); }", "        exit: function () { }")], ['L-apdraw-drUndo'], ['apdraw']),
    'm-busy': ([('mod', "        if (drawing) return Promise.resolve(no('A pivot is already being drawn.'));", "")], ['L-apdraw-drBusy'], ['apdraw']),
    # what is kept from the pivot on screen
    'm-carry': ([('mod', "                v.shade = at(cur.aggShade, j); v.format = at(cur.aggFormat, j); v.highlight = at(cur.aggHighlight, j);\n", "")], ['L-paround-carryLook'], ['paround']),
    'm-topcarry': ([('mod', "                rank = { rankN: cur.rankN, rankDir: cur.rankDir, rankAgg: cur.rankAgg, rankOther: cur.rankOther !== false, rankScope: cur.rankScope || null };", "                rank = rank;")], ['L-paround-carryTop'], ['paround']),
    'm-keepsort': ([('main', "            if (same && chain) _pnbPivotSortNext = { chain: chain, of: was };\n", "")], ['L-paround-keepSort'], ['paround']),
    'm-grwarn': ([('mod', "        if (st.grouped) warn.push(", "        if (false) warn.push(")], ['L-gapply-grWarn'], ['gapply']),
    # the twin, the loader
    'm-twin': ([('mod', "    var RANKABLE = ['sum', 'count', 'avg', 'median', 'min', 'max', 'distinct', 'stddev', 'range', 'count_filled', 'count_blank'];", "    var RANKABLE = ['sum', 'count', 'avg', 'median', 'min', 'max', 'distinct', 'stddev', 'range', 'count_filled'];")], ['S-twin'], []),
    'm-lazy': ([('main', "                var src = (window.PENUMBRA_PIVOTAPPLY_ASSETS && window.PENUMBRA_PIVOTAPPLY_ASSETS.js) || 'js/penumbra_pivotapply.js';", "                var src = 'js/penumbra_pivotapply.js';")], ['L-apdesc-lazyAfter', 'S-loader'], ['apdesc']),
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
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_pivotapply.js'), 'css': os.path.join('css', 'main.css'), 'index': 'index.php'}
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
    norm = lambda g: [x.strip().strip("'\"") for x in g.split(',')]
    m = re.search(r"const rankableTypes = \[([^\]]*)\];", texts['main'])
    a = re.search(r"var RANKABLE = \[([^\]]*)\];", texts['mod'])
    tw = bool(m and a and norm(m.group(1)) == norm(a.group(1)))
    out.append(('S-twin', tw, 'main %s / module %s' % (m and norm(m.group(1)), a and norm(a.group(1)))))
    want = ("    window.PENUMBRA_PIVOTAPPLY_ASSETS = {\n"
            "      js: 'js/penumbra_pivotapply.js?v=<?php echo filemtime('js/penumbra_pivotapply.js'); ?>'\n"
            "    };\n")
    idx = texts['index'].replace('\r\n', '\n')
    out.append(('S-asset', idx.count(want) == 1 and idx.index(want) < idx.index('<?php /* --- CLIENT ERROR TELEMETRY'), 'the asset line x%d' % idx.count(want)))
    ld = "var src = (window.PENUMBRA_PIVOTAPPLY_ASSETS && window.PENUMBRA_PIVOTAPPLY_ASSETS.js) || 'js/penumbra_pivotapply.js';"
    out.append(('S-loader', texts['main'].count(ld) == 1, 'the loader line x%d' % texts['main'].count(ld)))
    return out

sys.path.insert(0, os.path.join(TESTS, 'pivmenu'))
import mk_harness as pm
def build_page(index_src):
    src = open(pm.PVSHADE, encoding='utf-8').read()
    def rep(old, new):
        nonlocal src
        if src.count(old) != 1: raise SystemExit('page anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)
    rep('<table id="pivot-agg-table"><thead><tr><th class="pat-opt"></th></tr></thead><tbody id="pivot-agg-table-body"></tbody></table>\n',
        '<button id="pivotBtn" type="button">Pivot</button>\n'
        # index.php's own way back to the table (Undo to the table presses it); not on the pvshade page
        + '<button id="exitPivotModeBtn" class="themed-link-button" style="display: none;">Restore Transaction List</button>\n'
        + pm.lift_builder(index_src) + '\n')
    rep('<script src="help_stub.js"></script>\n', '<script src="penumbra_tiles.js"></script>\n<script src="help_stub.js"></script>\n')
    # index.php's asset line, as the page gives it (S-asset checks the real one)
    rep('<script src="main_hc.js"></script>\n', '<script>window.PENUMBRA_PIVOTAPPLY_ASSETS = { js: "penumbra_pivotapply.js?v=1" };</script>\n<script src="main_hc.js"></script>\n')
    return src

stage = tempfile.mkdtemp(prefix='pnb_pa_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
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
    w('penumbra_pivotapply.js', texts['mod'])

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
    print('under test: %s' % json.dumps({k: v.split('penumbra')[-1] for k, v in cand.items()}))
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
