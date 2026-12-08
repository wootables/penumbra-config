# =============================================================================
# PIVOTHEAT SUITE (2026-10-10) - a pivot's heat across a THEME SWITCH, without a
# rebuild of the pivot. The REAL main.js on the shade suite's harness (saveconf
# fixture, the report's pivot) with heatmap() from the report snippet; the switch
# is made through #spThemeSelector (the Settings panel's own handler).
#   pbar   style=bar: dark-theme bars re-tinted to AA, lengths kept, light again on the way back
#   pfill  fills follow the theme, AA text everywhere
#   pfmt   a format() colour still wins over the recoloured fill
#   plazy  a Collapsible pivot built on demand: rows built after the switch are dark too
#   plain  no heat: no registry, nothing to do
#
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME]
# Headless Edge over CDP; stages into %TEMP%\pnb_ph_*; writes nothing to the webroot.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js']
SCN = ['pbar', 'pfill', 'pfmt', 'plazy', 'plain', 'pkeep', 'fbar', 'pdens', 'fdens']
SCN_Q = {}
CHK = {
    # densitysw (2026-10-10): a DENSITY switch rebuilds nothing and formats nothing
    'pdens': ['densityApplied', 'noRebuild', 'groupsKept'],
    'fdens': ['densityApplied', 'noPass', 'barsKept'],
    'pkeep': ['noRebuild', 'recolored'],
    'fbar': ['bars', 'onePass', 'darkAA'],
    'pbar': ['lightAA', 'registry', 'darkAA', 'darkRetinted', 'lengthsKept', 'backSame'],
    'pfill': ['lightAA', 'darkAA', 'followsTheme'],
    'pfmt': ['formatAtRender', 'formatStillWins', 'fillChanged'],
    'plazy': ['isLazy', 'built', 'lateRowsDark'],
    'plain': ['noRegistry', 'noHeat', 'stillNoHeat'],
}
# Frozen from the first control run (live main.js 6d32f821, 2026-10-10). The live build DID follow
# the theme - by REBUILDING the pivot on every switch (the snippet re-render) - so the colour
# checks hold there; what it lacks is the registry, a switch without a rebuild, and ONE pass.
# Refrozen for densitysw (live main.js ed59cdb1 = pivotheat 7cbd592): the theme checks hold there;
# a DENSITY switch still rebuilt the pivot (reopening a closed group) and ran a full formatting pass.
CONTROL_RED = ['L-pdens-noRebuild', 'L-pdens-groupsKept', 'L-fdens-noPass']
MUTANTS = {
    # the switch re-renders the snippet the old way: the pivot is rebuilt, the flat table formatted twice
    'nothemeopt': ([('main', "renderReportSnippet(null, false, { themeSwitch: true });", "renderReportSnippet(null, false);")],
                   ['L-pkeep-noRebuild', 'L-fbar-onePass'], ['pkeep', 'fbar']),
    'regenpivot': ([('main', "if (_pivotVisible && !_restyleOnly && currentPivotSettings", "if (_pivotVisible && currentPivotSettings")],
                   ['L-pkeep-noRebuild', 'L-pdens-noRebuild'], ['pkeep', 'pdens']),
    'flatpass': ([('main', "if (!_pivotVisible && !_restyleOnly) {", "if (!_pivotVisible) {")], ['L-fbar-onePass', 'L-fdens-noPass'], ['fbar', 'fdens']),
    # densitysw: the density switch re-renders the snippet the old way (pivot rebuilt, groups reset, table formatted)
    'densityopt': ([('main', "renderReportSnippet(null, false, { densitySwitch: true });", "renderReportSnippet(null, false);")],
                   ['L-pdens-noRebuild', 'L-pdens-groupsKept', 'L-fdens-noPass'], ['pdens', 'fdens']),
    # the snippet re-render knows only the theme switch
    'densityflag': ([('main', "var _restyleOnly = !!(opts && (opts.themeSwitch || opts.densitySwitch));", "var _restyleOnly = !!(opts && opts.themeSwitch);")],
                    ['L-pdens-noRebuild', 'L-fdens-noPass'], ['pdens', 'fdens']),
    # no in-place recolour: with no rebuild the pivot keeps the old theme's colours
    'norecolor': ([('main', "        try { _pnbPivotHeatRecolor(); } catch (e) { console.warn('pivot heat recolour:', e); }", "")],
                  ['L-pbar-darkAA', 'L-pkeep-recolored', 'L-pfill-followsTheme'], ['pbar', 'pkeep', 'pfill']),
    # the epoch never moves: the colorizers are never rebuilt (recolour and late rows keep the old theme)
    'noepoch': ([('main', "        _pnbThemeEpoch++;\r\n", "")], ['L-pbar-darkAA', 'L-plazy-lateRowsDark'], ['pbar', 'plazy']),
    # the recolour overwrites a format() colour
    'formatwin': ([('main', "if (cur === '' || cur === m.o[p]) st.setProperty(p, m.n[p]);", "st.setProperty(p, m.n[p]);")],
                  ['L-pfmt-formatStillWins'], ['pfmt']),
    # no registry on the table: nothing to recolour
    'noreg': ([('main', "        if (_heatReg) html = html.replace('<table id=\"pivotResultTable\"', '<table id=\"pivotResultTable\" data-pnb-heat=\"' + _heatReg.id + '\"');", "")],
              ['L-pbar-registry', 'L-pbar-darkAA'], ['pbar']),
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
if scn_only: SCN = [scn_only]
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'sr': 'schedule_runner.php', 'css': os.path.join('css', 'main.css')}
cand = {k: pick(v) for k, v in RELS.items()}
if control: cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    h = '\r\n;try { window.__HC = {}; } catch (e) { window.__HC_ERR = String(e); }\r\n'
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    lz = '    let _pivotLazyMinRows = _PIVOT_LAZY_MIN_ROWS_DEFAULT;\r\n'
    if out.count(lz) != 1: raise SystemExit('lazy anchor count %d' % out.count(lz))
    out = out.replace(lz, '    let _pivotLazyMinRows = (window.__LAZYMIN || _PIVOT_LAZY_MIN_ROWS_DEFAULT);\r\n')
    # count pivot builds (window.__GEN): a theme switch must recolour, not rebuild
    gp = '    function generatePivotTable(pivotData, '
    gi = out.find(gp)
    if gi < 0 or out.count(gp) != 1: raise SystemExit('generatePivotTable anchor count %d' % out.count(gp))
    gb = out.find('{', gi) + 1
    out = out[:gb] + ' window.__GEN = (window.__GEN || 0) + 1;' + out[gb:]
    # count formatting passes (window.__CF): a theme switch must not pay for two
    cp = '    function applyConditionalFormatting('
    ci = out.find(cp)
    if ci < 0 or out.count(cp) != 1: raise SystemExit('applyConditionalFormatting anchor count %d' % out.count(cp))
    cb = out.find('{', ci) + 1
    out = out[:cb] + ' window.__CF = (window.__CF || 0) + 1;' + out[cb:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

stage = tempfile.mkdtemp(prefix='pnb_ph_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
for f in ('harness.html', 'driver.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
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
    open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(texts['main']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'main.css'), 'wb').write(texts['css'].encode('utf-8', 'surrogateescape'))

def run_parity(texts):
    r = run_page('harness.html?scn=parity')
    if r.get('fatal'): return [('F-parity', False, r['fatal'][:400])]
    out = [('E-parity', not r.get('errors') and not r.get('hookErr'), 'errors %s %s' % (r.get('errors'), r.get('hookErr')))]
    chk = r.get('chk') or {}
    for c in ('ran', 'parseBar'):
        out.append(('L-parity-' + c, chk.get(c) is True, str(chk.get(c))))
    d = tempfile.mkdtemp(prefix='pnb_shp_')
    try:
        srp = os.path.join(d, 'sr.php'); fxp = os.path.join(d, 'parity.json')
        open(srp, 'wb').write(texts['sr'].encode('utf-8', 'surrogateescape'))
        open(fxp, 'w', encoding='utf-8').write(json.dumps(r.get('info') or {}))
        res = subprocess.run([PHP, '-n', os.path.join(HERE, 'test_parity.php'), srp, fxp], capture_output=True, text=True)
        for line in res.stdout.splitlines():
            m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s+(.*)', line)
            if m: out.append(('P-' + m.group(2).replace('P-', ''), m.group(1) == 'PASS', m.group(3)))
        if 'TOTAL' not in res.stdout: out.append(('P-ran', False, (res.stdout + res.stderr)[-400:]))
        l = subprocess.run([PHP, '-n', '-l', srp], capture_output=True, text=True).stdout
        out.append(('P-lint-sr', 'No syntax errors' in l, l.strip()[:200]))
    finally:
        shutil.rmtree(d, ignore_errors=True)
    return out

def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, SCN_Q.get(s, '')))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400])); continue
        out.append(('E-' + s, not r.get('errors') and not r.get('hookErr'), 'errors %s %s' % (r.get('errors'), r.get('hookErr'))))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(r.get('info'))[:400]) if v is not True else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in ([one_mutant] if one_mutant else list(MUTANTS)):
            edits, must, scns = MUTANTS[m]
            t = mutate(texts, m)
            write_stage(t)
            res = run_browser(scns)
            red = [a for a, p, _ in res if not p]
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-15s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = run_browser(SCN)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-30s %s' % ('PASS' if passed else 'FAIL', a, d[:400]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            if CONTROL_RED is None:
                print('CONTROL: not frozen yet - red set: %s' % ' '.join(failed)); print('RESULT: RED')
            else:
                exact = sorted(failed) == sorted(CONTROL_RED)
                print('CONTROL: %s (expected red: %s)' % ('as expected' if exact else 'NOT as expected', ' '.join(CONTROL_RED)))
                print('RESULT: GREEN' if exact else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    try: edge.kill()
    except Exception: pass
    try: srv.kill()
    except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
