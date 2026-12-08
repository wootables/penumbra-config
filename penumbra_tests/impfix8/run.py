# =============================================================================
# IMPFIX8 SUITE (2026-12-04) - the page half of impfix8 (imports and added rows, the runners-up of audit 3): the REAL
# main.js in two harnesses, driven by headless Edge over CDP.
#   b  impgrant's harness (stubbed manage_imports.php), driver_b8.js:
#        xlsx        _xlsxShownValues: a whole number of 16 digits keeps every digit; a float's tail still goes
#        dup         Duplicate: listed and SUCCESS only once the server made the copy; a refusal (400, or 200 with an
#                    error) says why and lists nothing; a copy of an import this page alone holds, at once
#        appendnote  rows added to an import: the answer's text_columns said (a number column now read as text)
#   s  scratchrows' harness (the hiddencols fixture, the Data card's Add rows), with the row limiter and the status
#      bar's lead segment (#sbRowLimitWarn) lifted from the index.php under test, driver_s8.js:
#        gorder      grouped: the Add rows grid in the order the columns show (a block pasted without its names lands
#                    under the right columns)
#        keptorder   lines left in the grid come back under their own columns after the columns move
#        glimit      grouped, 200 rows with the limiter on + 2 added: the warning stays
#        plimit      pivot, the same + 1 added: the status bar's warning stays
#        flimit      flat (fixed before, metricsweep4): the control for the two above
#
#   py -3 -I run.py [--main <main.js>] [--index <index.php>] [--scn a,b] [--control]
#   --control: the main.js passed is one WITHOUT impfix8: every "fix" check must be red, every "base" check green.
# Stages into %TEMP%\pnb_i8p_*; reads the app's libraries from the live folder, writes nothing there.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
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
FAM = {'xlsx': 'b', 'dup': 'b', 'appendnote': 'b', 'gorder': 's', 'keptorder': 's', 'glimit': 's', 'plimit': 's', 'flimit': 's'}
SCN = list(FAM)
# (check, kind): 'fix' = impfix8's own (red without it), 'base' = holds with or without it (the scenario's footing)
CHK = {
    'xlsx': [('bigId', 'fix'), ('floatTail', 'base'), ('pastSafe', 'base'), ('text', 'base')],
    'dup': [('noEarlyListing', 'fix'), ('refuseNoPhantom', 'fix'), ('refuseSaid', 'base'), ('refuse200NoPhantom', 'fix'),
            ('refuse200Said', 'fix'), ('successListed', 'base'), ('successSaid', 'base'), ('successRows', 'base'), ('localAtOnce', 'base')],
    'appendnote': [('textNote', 'fix'), ('plainQuiet', 'base')],
    'gorder': [('gridOrder', 'fix'), ('pastedPlace', 'fix')],
    'keptorder': [('orderMoved', 'base'), ('keptByName', 'fix'), ('keptNote', 'fix'), ('keptAdded', 'fix')],
    'glimit': [('iconBefore', 'base'), ('countHasAdded', 'base'), ('iconAfter', 'fix')],
    'plimit': [('warnBefore', 'base'), ('sourceHasAdded', 'base'), ('warnAfter', 'fix')],
    'flimit': [('iconBefore', 'base'), ('iconAfter', 'base')],
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
main_js = opt('--main', os.path.join(APP, 'js', 'main.js'))
index_php = opt('--index', os.path.join(APP, 'index.php'))
scns = [s for s in opt('--scn', ','.join(SCN)).split(',') if s]
control = flag('--control')
for s in scns:
    if s not in FAM: raise SystemExit('unknown scenario ' + s)

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    h = ('\r\n;try { window.__HC = {}; window.__HC.psb = populateSelectorBox; window.__HC.menu = showImportMoreOptions;'
         ' window.__HC.shown = _xlsxShownValues;'
         ' window.__HC.clearToasts = function () { var e = _pnbToastEls(); if (e && e.target) _pnbToastClearDock(e.target); };'
         ' } catch (e) { window.__HC_ERR = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '\r\ntry { window.__HC_FN = getReportFilename; } catch (e) { window.__HC_ERR2 = String(e); }\r\n})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    out = out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
    md = '                    data = _pnbScratchMerge(data);\r\n'
    if out.count(md) != 1: raise SystemExit('merge anchor count %d' % out.count(md))
    return out.replace(md, md + '                    window.__HC_DATA = data;\r\n')

def rep(src, old, new, what):
    if src.count(old) != 1: raise SystemExit('%s anchor x%d: %r' % (what, src.count(old), old[:90]))
    return src.replace(old, new)

def harness_b():
    src = open(os.path.join(SUITES, 'impgrant', 'harness.html'), encoding='utf-8').read()
    src = rep(src, '<title>impgrant</title>', '<title>impfix8 b</title>', 'b')
    return rep(src, '<script src="driver.js"></script>', '<script src="driver_b8.js"></script>', 'b')

def lead_segment():
    idx = open(index_php, encoding='utf-8', errors='replace').read()
    m = re.search(r'(?s)<div class="sb-seg sb-lead">.*?</div>', idx)
    if not m: raise SystemExit('no status bar lead segment in ' + index_php)
    seg = re.sub(r'(?s)<\?php.*?\?>', '', m.group(0))
    if 'id="sbRowLimitWarn"' not in seg: raise SystemExit('no #sbRowLimitWarn in the lead segment')
    return seg

def harness_s():
    src = open(os.path.join(SUITES, 'scratchrows', 'harness.html'), encoding='utf-8').read()
    src = rep(src, '<title>scratchrows</title>', '<title>impfix8 s</title>', 's')
    src = rep(src, '<script src="driver.js"></script>', '<script src="driver_s8.js"></script>', 's')
    # the limiter, as index.php ships it (a report's saved noLimit switches it at load)
    src = rep(src, '  <span id="resultCount"></span>\n',
              '  <span id="resultCount"></span>\n  <div style="display:none"><button id="toggleLimitBtn" class="toolbar-icon"></button></div>\n', 's')
    src = rep(src, '<div id="pnbStatusBar">\n', '<div id="pnbStatusBar">\n  ' + lead_segment() + '\n', 's')
    # *limit: a run the limiter capped (200 rows, limit on); gorder: V_STATUS moved first, V_AMOUNT hidden
    src = rep(src, "    if (window.__SCN === 'money') rows.length = 40;\n",
              "    if (window.__SCN === 'money') rows.length = 40;\n    if (/limit$/.test(window.__SCN)) rows.length = 200;\n", 's')
    src = rep(src, '    var S = window.__SCN;\n',
              '    var S = window.__SCN;\n    if (/limit$/.test(S)) st.noLimit = false;\n'
              '    if (S === "gorder") { st.visibleColumns = ["#", 5, 0, 1, 3, 4]; st.columnOrder = [5, 0, 1, 2, 3, 4].concat(order.slice(6)); }\n', 's')
    return src

print('main.js under test: %s%s' % (main_js, '   (CONTROL: a build without impfix8)' if control else ''), flush=True)
stage = tempfile.mkdtemp(prefix='pnb_i8p_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('main.css', 'density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
open(os.path.join(stage, 'harness_b.html'), 'w', encoding='utf-8', newline='\n').write(harness_b())
open(os.path.join(stage, 'harness_s.html'), 'w', encoding='utf-8', newline='\n').write(harness_s())
for f in ('driver_b8.js', 'driver_s8.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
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
        call('Page.navigate', {'url': 'http://127.0.0.1:%d/harness_%s.html?scn=%s' % (hp, FAM[scn], scn)})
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
    p = f = 0; failed = []; held = []; basered = []
    for s in scns:
        r = run_page(s)
        if r.get('fatal'):
            print('  FAIL  F-%-28s %s' % (s, (r.get('fatal') or '')[:600]), flush=True); f += 1; failed.append('F-' + s)
        errs = (r.get('errors') or []) + ([r.get('hookErr')] if r.get('hookErr') else [])
        print('  %s  %-30s %s' % ('PASS' if not errs else 'FAIL', 'E-' + s, ('errors %s' % errs)[:400]), flush=True)
        if errs: f += 1; failed.append('E-' + s)
        else: p += 1
        chk = r.get('chk') or {}
        for c, kind in CHK[s]:
            v = chk.get(c)
            ok = v is True
            name = 'L-%s-%s' % (s, c)
            print('  %s  %-30s %-4s %s' % ('PASS' if ok else 'FAIL', name, kind, '' if ok else ('%s   info %s' % (v, json.dumps(r.get('info'))[:900]))), flush=True)
            if ok: p += 1
            else: f += 1; failed.append(name)
            if control and kind == 'fix' and ok: held.append(name)
            if control and kind == 'base' and not ok: basered.append(name)
    print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
    if control:
        print('CONTROL: fix checks that hold WITHOUT impfix8: %s; base checks red: %s' % (' '.join(held) or 'none', ' '.join(basered) or 'none'))
        print('RESULT: GREEN' if not held and not basered else 'RESULT: RED')
    else:
        print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    try: edge.kill()
    except Exception: pass
    try: srv.kill()
    except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
