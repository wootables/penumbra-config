# IMPFIX7 SUITE (2026-12-04) - the page half of impfix7 (imports): the REAL main.js in the impgrant harness
# (stubbed endpoints), driven by driver_b.js:
#   parse    lone quote (paste + CSV), totals line (paste, CSV, XLSX), sparse Total note, the [IMPORT] title
#   owner    whose an import is: sidebar, menu title, Add rows targets and "already exists" line; a viewer keeps the rest
#   bootown  list_for_report (MINE, no USER_ID) then action=list (USER_ID): the owner named; &names= as the server reads
#   run      the run's importRefs, the sidebar highlight, the run again after an append (commented-out tag, name=X;)
#   save     the save's link requests (names as the server reads them) and every link answer said; the Save dialog
#            warning for a commented-out tag
# Usage: py -3 -I run.py [--main <main.js>] [--scn a,b]   (default main.js: the live site's js\main.js)
# Headless Edge over CDP; stages into %TEMP%\pnb_b7_*; reads the app's libraries from the live folder, writes nothing there.
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
try:
    import websocket
except ImportError:   # -I leaves out the user site-packages, where websocket-client lives
    import site
    sys.path.append(site.getusersitepackages())
    import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
SUITES = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js']
SCN = ['parse', 'owner', 'bootown', 'run', 'save']
URLX = {'bootown': '&id=zzconf'}
CHK = {
    'parse': ['pasteLoneQuote', 'csvLoneQuote', 'csvDitto', 'csvQuotedNewline', 'pasteTotals', 'pasteTotalsNote', 'gridTotalsNote', 'csvAverages',
              'csvSparseNote', 'csvKeepsTotalCorp', 'csvKeepsTextTotals', 'xlsxTotals', 'xlsxSparseNote', 'tagNamesUnit', 'titleNameSemi',
              'titlePlain'],
    'owner': ['sideColleague', 'sideViewer', 'sideMine', 'menuColleague', 'adminKeeps', 'menuViewer', 'viewerKeeps', 'viewerBare',
              'optColleague', 'optViewer', 'optMine', 'existsColleague', 'existsViewer', 'appendColleague'],
    'bootown': ['namesSent', 'ownerNamed', 'sideNamed'],
    'run': ['refsAsServer', 'hlAsServer', 'noRerunComment', 'rerunNameSemi'],
    'save': ['saved', 'linkIds', 'notYoursSaid', 'errorSaid', 'ownerHasSaid', 'ownerNameQuiet', 'linkedQuiet', 'keptSaid',
             'ownerSameSaid', 'ownerFromList', 'ownerAnswerFallback', 'warnHiddenComment', 'warnShownTag'],
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
main_js = opt('--main', os.path.join(APP, 'js', 'main.js'))
scns = [s for s in opt('--scn', ','.join(SCN)).split(',') if s]

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    h = ('\r\n;try { window.__HC = {}; window.__HC.psb = populateSelectorBox; window.__HC.menu = showImportMoreOptions;'
         ' window.__HC.parseCSV = parseCSVToObjects; window.__HC.xlsxRows = _xlsxSheetToObjects;'
         ' window.__HC.notes = function () { return _pnbParseNotes; }; window.__HC.resetNotes = function () { _pnbParseNotes = []; };'
         ' window.__HC.title = detectSingleTableTitle; window.__HC.hl = updateSelectorHighlights;'
         ' window.__HC.tagNames = (typeof _pnbImportTagNames === "function") ? _pnbImportTagNames : null;'
         ' window.__HC.clearToasts = function () { var e = _pnbToastEls(); if (e && e.target) _pnbToastClearDock(e.target); };'
         ' } catch (e) { window.__HC_ERR = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')

def harness():
    src = open(os.path.join(SUITES, 'impgrant', 'harness.html'), encoding='utf-8').read()
    def rep(old, new):
        nonlocal src
        if src.count(old) != 1: raise SystemExit('harness anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)
    rep('<title>impgrant</title>', '<title>impfix7 B</title>')
    # the Save dialog's opener and its import warning (index.php has both)
    rep('<button id="executeQuery">Run</button>', '<button id="executeQuery">Run</button><button id="saveQuery">Save</button>'
        '<div id="importDataSaveWarning" style="display:none">imports warning</div>')
    # bootown: a report that reads an import (and names another in a comment), opened by an administrator: the
    # report's list says MINE without USER_ID (the new list_for_report for a non-editor), your own list says USER_ID
    rep('<script src="main_hc.js"></script>', '''<script>
  if (window.__SCN === 'bootown') {
    penumbra_vars.preloadedState.query = "SELECT * FROM [IMPORT; name=ZZ_LIST] t -- [IMPORT; name=ZZ_OLD]\\n";
    window.__IMPORT_ANSWER = function (b) {
      if (b.action === 'list') return { ok: true, json: { status: 'success', data: [
        { ID: 5, IMPORT_NAME: 'ZZ_LIST', FILENAME: 'z.csv', ROW_COUNT: 3, USER_ID: 'ann', MINE: 0 },
        { ID: 6, IMPORT_NAME: 'ZZ_MINE', FILENAME: 'm.csv', ROW_COUNT: 2, USER_ID: 'harness', MINE: 1 } ] } };
      if (b.action === 'list_for_report') return { ok: true, json: { status: 'success', data: [
        { ID: 5, IMPORT_NAME: 'ZZ_LIST', FILENAME: 'z.csv', ROW_COUNT: 3, MINE: 0 } ] } };
      return { ok: true, json: { status: 'success' } };
    };
  }
</script>
<script src="main_hc.js"></script>''')
    return src

print('main.js under test: %s' % main_js, flush=True)
stage = tempfile.mkdtemp(prefix='pnb_b7_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('main.css', 'density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
open(os.path.join(stage, 'harness.html'), 'w', encoding='utf-8', newline='\n').write(harness())
shutil.copyfile(os.path.join(HERE, 'driver_b.js'), os.path.join(stage, 'driver.js'))
open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(open(main_js, 'rb').read().decode('utf-8', 'surrogateescape')).encode('utf-8', 'surrogateescape'))

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        call('Page.navigate', {'url': 'http://127.0.0.1:%d/harness.html?scn=%s%s' % (hp, scn, URLX.get(scn, ''))})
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

try:
    p = f = 0; failed = []
    for s in scns:
        r = run_page(s)
        if r.get('fatal'):
            print('  FAIL  F-%-28s %s' % (s, (r.get('fatal') or '')[:600]), flush=True); f += 1; failed.append('F-' + s)
        errs = (r.get('errors') or []) + ([r.get('hookErr')] if r.get('hookErr') else [])
        print('  %s  %-30s %s' % ('PASS' if not errs else 'FAIL', 'E-' + s, ('errors %s' % errs)[:400]), flush=True)
        if errs: f += 1; failed.append('E-' + s)
        else: p += 1
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c)
            ok = v is True
            print('  %s  %-30s %s' % ('PASS' if ok else 'FAIL', 'L-%s-%s' % (s, c), '' if ok else ('%s   info %s' % (v, json.dumps(r.get('info'))[:700]))), flush=True)
            if ok: p += 1
            else: f += 1; failed.append('L-%s-%s' % (s, c))
    print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
    print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    try: edge.kill()
    except Exception: pass
    try: srv.kill()
    except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
