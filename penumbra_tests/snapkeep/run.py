# =============================================================================
# SNAPKEEP SUITE (2026-12-14) - a snapshot keeps its own layout (main.js _pnbSnapKeep*).
#   page half   snaplayout's harness + driver.js: the REAL main.js; snapshots loaded through
#               loadSnapshotData (window.__pnbSnap.load), the header's pill / chip clicked.
#     kloc   a LOCAL snapshot: pill on a change, Discard, Keep writes the record's view,
#            reopened in it, the x removes it
#     krow   rows per page: pill, Discard, Keep, reopened; not the report's own setting, which
#            comes back on the way out and under a second snapshot (2026-12-15)
#     kgrp   a grouping made on the view: pill, Discard ungroups, Keep writes it, reopened
#            grouped; a kept grouping on a missing column leaves the table
#     ksrv   a SERVER snapshot: Keep posts update_view; a reader who may not change it gets
#            the layout and a chip with no x; nothing while the column is not there
#   L-<scn>-<check>, E-<scn>
#   py -3 run.py [--main PATH_TO_main.js] [--mutants | --mutant NAME] [--scn S]
# Headless Edge over CDP; stages into %TEMP%\pnb_sk_*; writes nothing to the webroot.
# =============================================================================
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request, importlib.util
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js',
        'penumbra_a11y.js', 'penumbra_grouplist.js', 'penumbra_cellsel.js']
SCN = ['kloc', 'krow', 'kgrp', 'ksrv', 'kcalc']
CHK = {
    'kloc': ['setup', 'quietAtOpen', 'pillOnSort', 'discardBack', 'pillOnHide', 'keepWrites', 'chipAfterKeep', 'reopenApplied', 'reopenQuiet', 'unkeepClears'],
    'krow': ['setup', 'pillOnRows', 'notTheReports', 'discardBack', 'keepWritesRows', 'secondOwn', 'reopenRows', 'liveBack'],
    'kgrp': ['setup', 'pillOnGroup', 'discardUngroups', 'keepWritesGroup', 'chipAfterKeep', 'reopenGrouped', 'missingColumnFlat'],
    'kcalc': ['setup', 'addAsks', 'noFalseLoss', 'cancelStays', 'removeAsks', 'saysLoss', 'callerTold', 'goOpensOnLive', 'goRemoves'],
    'ksrv': ['setup', 'pillOnSort', 'keepPosts', 'chipAfterKeep', 'readerApplied', 'readerNoControls', 'notReadyNothing', 'refusedStaysUnsaved'],
}
NEW = set()
MUTANTS = {
    # Keep stores nothing in the record
    'm-nowrite': ([("        if (!_pnbSnapKeepWrite(s, function (rec) { rec.view = now; })) return;", "        if (!_pnbSnapKeepWrite(s, function (rec) { })) return;")], ['L-kloc-keepWrites'], ['kloc']),
    # the kept sort is not applied on opening
    'm-nosort': ([("            sortCriteria = out;\n            _pnbResortFlatView();\n        }\n    }\n    function _pnbSnapKeepSync() {", "        }\n    }\n    function _pnbSnapKeepSync() {")], ['L-kloc-reopenApplied'], ['kloc']),
    # the kept columns are not applied on opening
    'm-nolay': ([("        if (v.lay && Array.isArray(v.lay.order)) applyColumnLayoutByName(v.lay);", "")], ['L-kloc-reopenApplied', 'L-ksrv-readerApplied'], ['kloc', 'ksrv']),
    # a server snapshot's Keep goes to this browser's store
    'm-srvlocal': ([("        if (info && info.shared) {\n            _pnbSnapKeepPost(s, now, this, function () {", "        if (false) {\n            _pnbSnapKeepPost(s, now, this, function () {")], ['L-ksrv-keepPosts'], ['ksrv']),
    # a reader who may not change it gets the controls
    'm-readerx': ([("        return { shared: true, can: !!m.can };", "        return { shared: true, can: true };")], ['L-ksrv-readerNoControls'], ['ksrv']),
    # a grouping is not part of what is kept
    'm-nogrp': ([("            out.grp = JSON.parse(JSON.stringify(g));", "")], ['L-kgrp-keepWritesGroup'], ['kgrp']),
    # a kept grouping is not drawn on opening
    'm-nogrpapply': ([("                if (has) window._pnbGmKeep.apply(JSON.parse(JSON.stringify(v.grp)));", "                if (has) { }")], ['L-kgrp-reopenGrouped'], ['kgrp']),
    # (no mutant for missingColumnFlat: with the column check gone the grouping form itself refuses an unknown
    # column, so the table stays either way; the check guards the outcome, whichever of the two holds it)
    # rows per page is not part of what is kept
    'm-norows': ([("        if (!_pnbPagerClosed()) out.rows = String(_pnbRowsHere());", "")], ['L-krow-pillOnRows', 'L-krow-keepWritesRows'], ['krow']),
    # kept rows are not applied on opening. (2026-12-28, faultfix4) since snaplazy2 (12-15) they are set before the table is built as well: both places are taken out
    'm-norowsapply': ([("        $s.val(r).trigger('change');\n    }\n    function _pnbSnapKeepRowsOk", "    }\n    function _pnbSnapKeepRowsOk"),
                       ("        if (own && _pnbRowsHere() !== r) { $s.val(r); _pnbRowsCap = null; }\n", "")], ['L-krow-reopenRows', 'L-krow-discardBack'], ['krow']),
    # a pick on a snapshot is written as the report's
    'm-rowspref': ([(" && !_pgShut && !_pnbSnapReportRows) {", " && !_pgShut) {")], ['L-krow-notTheReports'], ['krow']),
    # the snapshot's rows stay on the live table
    'm-rowsstay': ([("        if (k) _pnbSnapRowsPut(k);", "")], ['L-krow-liveBack', 'L-krow-secondOwn'], ['krow']),
    # (snapcalc) nothing asks: the editor opens over the snapshot, a Remove goes at once
    'm-noask': ([("        if (!isViewingSnapshot) return false;\n        var back = ", "        return false;\n        var back = ")], ['L-kcalc-addAsks', 'L-kcalc-removeAsks'], ['kcalc']),
    # (snapcalc) yes opens the editor without leaving the snapshot first
    'm-noleave': ([("            if (isViewingSnapshot) restoreOriginalData();\n", "")], ['L-kcalc-goOpensOnLive'], ['kcalc']),
    # the pill never shows
    'm-nopill': ([("        var dirty = !!now && JSON.stringify(now) !== _pnbSnapKeepBase;", "        var dirty = false;")], ['L-kloc-pillOnSort', 'L-ksrv-pillOnSort'], ['kloc', 'ksrv']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
main_path = opt('--main', None)
calc_path = opt('--calc', None)   # (snapcalc) js/penumbra_calc.js under test
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_colfmt.js'), 'calc': os.path.join('js', 'penumbra_calc.js'),
        'colw': os.path.join('js', 'penumbra_colwidths.js'), 'menu': os.path.join('js', 'penumbra_colmenu.js'),
        'mcss': os.path.join('css', 'penumbra_colmenu.css'), 'css': os.path.join('css', 'main.css'),
        'index': 'index.php', 'help': os.path.join('help', 'tips', 'settings-tips-storage.php')}
cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
if main_path and not control: cand['main'] = main_path
if calc_path and not control: cand['calc'] = calc_path
sys.path.insert(0, os.path.join(HERE, '..', 'snaplayout'))
import mk_harness
def read_b(p):
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    def one(old, new):
        nonlocal out
        if out.count(old) != 1: raise SystemExit('hook anchor x%d: %r' % (out.count(old), old[:60]))
        out = out.replace(old, new)
    one('    function hideLoading() {', '    function hideLoading() {\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
    one('    function restoreOriginalData() {', '    window.__pnbSnap = { load: function (s) { return loadSnapshotData(s); }, acl: function (l) { return applyColumnLayoutByName(l); } };\n    function restoreOriginalData() {')
    return out
def mutate(texts, name):
    t = dict(texts)
    for old, new in MUTANTS[name][0]:
        crlf = lambda x: x.replace('\n', '\r\n')
        if t['main'].count(old) != 1 and t['main'].count(crlf(old)) == 1:
            old, new = crlf(old), crlf(new)
        if t['main'].count(old) != 1: raise SystemExit("mutant '%s': anchor found %d times: %r" % (name, t['main'].count(old), old[:90]))
        t['main'] = t['main'].replace(old, new)
    return t

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_sk_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_cellsel.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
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
        pnbserve.open_page(call, 'http://127.0.0.1:%d/%s' % (hp, path))
        t0 = time.time()
        while time.time() - t0 < 400:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (400 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def help_stub(help_src):
    import re
    m = re.search(r'<div id="settings-tips-storage" hidden>.*?\n</div>', help_src, re.S)
    return 'window.__HELP_STUB = ' + json.dumps('<div id="searchHelpLightbox"></div>' + (m.group(0) if m else '')) + ';\n'

def write_stage(texts):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    w('harness.html', mk_harness.build(texts['index']))
    w('help_stub.js', help_stub(texts['help']))
    w('main_hc.js', hook(texts['main']))
    w('penumbra_colfmt.js', texts['mod'])
    w('penumbra_calc.js', texts['calc'])
    w('penumbra_colwidths.js', texts['colw'])
    w('penumbra_colmenu.js', texts['menu'])
    w('penumbra_colmenu.css', texts['mcss'])
    w('main.css', texts['css'])

def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, ('&rows=' + os.environ['PNB_ROWS']) if (s == 'sbig' and os.environ.get('PNB_ROWS')) else ''))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:600] + '   info %s' % json.dumps(r.get('info'))[:600])); continue
        out.append(('E-' + s, not r.get('errors'), 'errors %s' % r.get('errors')))
        chk = r.get('chk') or {}
        info = json.dumps(r.get('info'))
        print('  info %s: %s' % (s, info[:900]))
        for c in CHK[s]:
            v = chk.get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s' % v))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in ([one_mutant] if one_mutant else list(MUTANTS)):
            edits, must, scns = MUTANTS[m]
            write_stage(mutate(texts, m))
            res = run_browser(scns)
            red = [a for a, p, _ in res if not p]
            dead = [a[2:] for a in red if a.startswith('F-')]
            good = not [x for x in must if x not in red and not [d for d in dead if x.startswith('L-' + d + '-')]]
            okc += good; bad += (not good)
            print('  %s  mutant %-12s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = run_browser(SCN)
        p = f = 0; failed = []
        for a, passed, dd in res:
            print('  %s  %-28s %s' % ('PASS' if passed else 'FAIL', a, dd[:600]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            dead = {a[2:] for a, passed, _ in res if a.startswith('F-') and not passed}
            red = {a for a, passed, _ in res if not passed} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]}
            seen = {a for a, _, _ in res} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]}
            new_green = sorted(a for a in NEW if a in seen and a not in red)
            new_unseen = sorted(a for a in NEW if a not in seen)
            old_red = sorted(a for a in red if a not in NEW)
            print('CONTROL: new checks green on live (unexpected): %s' % (' '.join(new_green) or 'none'))
            print('CONTROL: new checks never run: %s' % (' '.join(new_unseen) or 'none'))
            print('CONTROL: old checks red on live (unexpected): %s' % (' '.join(old_red) or 'none'))
            print('RESULT: GREEN' if not new_green and not new_unseen and not old_red else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
