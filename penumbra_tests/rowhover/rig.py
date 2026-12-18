# The page of the rowhover suite: the REAL main.js and every stylesheet index.php links, on the pvshade harness (a saved
# nested pivot, the flat table, the grouped view), in headless Edge with a real pointer over CDP. run.py holds the checks.
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = next((p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p)), None)

def pvshade():
    for p in (os.path.join(os.path.dirname(HERE), 'pvshade'), os.path.join(TESTS, 'pvshade')):
        if os.path.exists(os.path.join(p, 'harness.html')): return p
    raise SystemExit('pvshade\\harness.html not found')

def hook(src):
    """main.js's ready closure runs at once, and the page counts its own hideLoading (= the report is on screen)"""
    anchor = '$(document).ready(function () {'; i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]; j = out.rfind('});'); out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')

def sheets(index):
    """the stylesheets index.php links, in its order; None = where it prints the themes' own CSS"""
    out = []
    for m in re.finditer(r'<link rel="stylesheet"(?: id="\w+")? href="(?:<\?php echo \')?css/([\w.-]+\.css)|^\s*penumbra_emit_theme_css\(\);', index, re.M):
        if m.group(1) not in out: out.append(m.group(1))
    if 'main.css' not in out or None not in out or out.index(None) < out.index('main.css') or len(out) < 15: raise SystemExit('the stylesheets of index.php were not read: %s' % out)
    return out

# What this suite's page adds to the harness. A pivot with THREE row fields, so that a row can begin with two spanning
# labels, one value with a colour scale and one without; one tier with a single row under it (its label spans one row).
# And 'nested': the flat table, all 300 rows on the page, with the column that holds a small table in nearly every row.
FIXTURE = r"""<script>
(function () {
  var S = window.__SCN, st = window.__STORED, rows = window.__rowsFixture;
  if (S === 'nested') { st.visibleColumns = ['#', 0, 1, 2, 3, 4, 5, window.__COLS.indexOf('H_JSON')]; st.rowsPerPage = 'all'; }
  if (!/^p/.test(S)) return;
  var keep = rows.filter(function (r) { return !(r.H_GROUP === 'East' && r.H_GROUP2 === 'Tier 2' && r.H_FLAG === 'Y'); });
  rows.length = 0; Array.prototype.push.apply(rows, keep);
  st.pivot.rows = ['H_GROUP', 'H_GROUP2', 'H_FLAG']; st.pivot.startExpanded = true; st.pivot.stickyColCount = 3;
  st.pivot.agg = ['sum', 'count']; st.pivot.aggLabels = ['Amt', 'N']; st.pivot.aggColOverrides = ['H_AMT', 'H_AMT']; st.pivot.aggShade = ['scale', null];
})();
</script>
<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style>
<style>#saveStateLightbox, #out { display: none !important; }</style>
"""

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

class Stage:
    """a folder the page is served from; main.css's text is swapped with put_css()"""
    def __init__(self, pick, keep=False):
        self.keep = keep; self.dir = tempfile.mkdtemp(prefix='pnb_rh_')
        try: self.fill(pick)
        except BaseException: self.close(); raise
    def fill(self, pick):
        self.index = open(pick('index.php'), encoding='utf-8', errors='surrogateescape').read(); self.sheets = sheets(self.index)
        for f in self.sheets:
            if f and f != 'main.css': shutil.copyfile(pick(os.path.join('css', f)), os.path.join(self.dir, f))
        open(os.path.join(self.dir, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n'); open(os.path.join(self.dir, 'driver.js'), 'wb').write(b'\n')
        main = open(pick(os.path.join('js', 'main.js')), 'rb').read().decode('utf-8', 'surrogateescape')
        self.main = main; self.put_main()
        emit = os.path.join(self.dir, 'emit.php'); tc = pick('themes_config.php')
        open(emit, 'w').write('<?php require %s; ob_start(); penumbra_emit_theme_css(); $c = ob_get_clean(); $o = array(); $t = penumbra_get_themes();\n'
                              'foreach (penumbra_get_active_theme_ids() as $i) $o[] = array($i, !empty($t[$i]["isDark"]), !empty($t[$i]["modern"]));\n'
                              'echo json_encode($o), "\\n", $c;' % json.dumps(tc.replace('\\', '/')))
        r = subprocess.run([PHP, '-n', emit], capture_output=True, text=True, encoding='utf-8', timeout=120); os.remove(emit)
        ids, _, self.themecss = r.stdout.partition('\n')
        if not ids.startswith('['): raise SystemExit('the themes were not read: ' + (r.stdout + r.stderr)[:400])
        self.themes = [tuple(x) for x in json.loads(ids)]                    # (id, isDark, modern)
        page = open(os.path.join(pvshade(), 'harness.html'), encoding='utf-8').read(); link = '<link rel="stylesheet" href="%s">\n'
        b = '<script src="jquery-3.7.1.min.js"></script>\n'
        for a in (link % 'main.css', link % 'density.css', link % 'penumbra_colwidths.css', b):
            if page.count(a) != 1: raise SystemExit('harness.html has changed: %s' % a.strip())
        page = page.replace(link % 'density.css', '').replace(link % 'penumbra_colwidths.css', '')
        page = page.replace(link % 'main.css', ''.join(self.themecss + '\n' if f is None else link % f for f in self.sheets)).replace(b, FIXTURE + b)
        open(os.path.join(self.dir, 'harness.html'), 'w', encoding='utf-8').write(page)
        for f in re.findall(r'<script src="([\w.-]+)"', page):               # the scripts the harness loads, whichever they are
            if not os.path.exists(os.path.join(self.dir, f)): shutil.copyfile(pick(os.path.join('js', f)), os.path.join(self.dir, f))
    def put_main(self, text=None): open(os.path.join(self.dir, 'main_hc.js'), 'wb').write(hook(text or self.main).encode('utf-8', 'surrogateescape'))
    def put_css(self, text): open(os.path.join(self.dir, 'main.css'), 'w', encoding='utf-8', newline='').write(text)
    def close(self):
        if self.keep: print('kept ' + self.dir); return
        for _ in range(20):
            shutil.rmtree(self.dir, ignore_errors=True)
            if not os.path.exists(self.dir): break
            time.sleep(0.5)

class Browser:
    def __init__(self, root, w=1500, h=1200):
        if not EDGE: raise SystemExit('Edge not found')
        self.dp, self.hp = free_port(), free_port(); self.prof = os.path.join(root, 'p')
        self.srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(self.hp), '--bind', '127.0.0.1', '--directory', root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions',
                                      '--user-data-dir=' + self.prof, '--window-size=%d,%d' % (w, h), '--remote-debugging-port=%d' % self.dp, '--remote-allow-origins=*', 'about:blank'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(200):
            try: self.jget('/json/version'); break
            except Exception: time.sleep(0.2)
    def jget(self, p, m='GET'):
        return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (self.dp, p), method=m), timeout=15).read().decode())
    def close(self):
        try:
            ws = websocket.create_connection(self.jget('/json/version')['webSocketDebuggerUrl'], timeout=10, suppress_origin=True)
            ws.send(json.dumps({'id': 1, 'method': 'Browser.close'})); time.sleep(0.5); ws.close()
        except Exception: pass
        try: self.edge.wait(10)
        except Exception: self.edge.kill()
        self.srv.kill()

class Page:
    def __init__(self, b, path):
        self.b = b; self.t = b.jget('/json/new?about:blank', 'PUT'); self.n = 0; self.events = []
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=300, suppress_origin=True)
        for m, p in (('Network.enable', None), ('Network.setCacheDisabled', {'cacheDisabled': True}), ('Page.enable', None), ('Runtime.enable', None),
                     ('Emulation.setFocusEmulationEnabled', {'enabled': True}), ('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (b.hp, path)})): self.call(m, p)
    def call(self, m, p=None):
        self.n += 1; mid = self.n; self.ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == mid:
                if 'error' in r: raise RuntimeError('%s: %s' % (m, r['error']))
                return r.get('result', {})
            if 'method' in r: self.events.append(r)
    def ev(self, expr, wait=False):
        r = self.call('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': wait})
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:1200])
        return r.get('result', {}).get('value')
    def until(self, expr, sec=90):
        t = time.time()
        while time.time() - t < sec:
            if self.ev(expr): return True
            time.sleep(0.15)
        return False
    def mouse(self, typ, x, y, button='none', clicks=0):
        self.call('Input.dispatchMouseEvent', {'type': typ, 'x': x, 'y': y, 'button': button, 'clickCount': clicks})
    def move(self, x, y): self.mouse('mouseMoved', x, y); self.frames()
    def frames(self): self.ev('new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { r(1); }); }); })', True)
    def restyled(self, expr):
        """how many elements the browser works out again while expr runs (a count, the same on a busy machine)"""
        self.frames(); self.events = []
        self.call('Tracing.start', {'transferMode': 'ReportEvents', 'traceConfig': {'includedCategories': ['devtools.timeline', 'disabled-by-default-devtools.timeline']}})
        self.ev(expr); self.call('Tracing.end'); got, done = [], False
        for e in self.events:
            if e['method'] == 'Tracing.dataCollected': got += e['params']['value']
            done = done or e['method'] == 'Tracing.tracingComplete'
        while not done:
            r = json.loads(self.ws.recv())
            if r.get('method') == 'Tracing.dataCollected': got += r['params']['value']
            done = r.get('method') == 'Tracing.tracingComplete'
        self.events = []; hits = [e for e in got if e.get('name') == 'UpdateLayoutTree' and 'elementCount' in e.get('args', {})]
        if not hits: raise RuntimeError('the trace holds no UpdateLayoutTree event')
        return sum(e['args']['elementCount'] for e in hits)
    def shot(self, fn, clip=None):
        import base64
        p = {'format': 'png'}
        if clip: p['clip'] = dict(clip, scale=1)
        open(fn, 'wb').write(base64.b64decode(self.call('Page.captureScreenshot', p)['data']))
    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.b.dp, self.t['id']), timeout=10).read()
        except Exception: pass

def open_report(b, scn, rows):
    """the harness page with the report of that name drawn. Under load a page sometimes never opens: one more try"""
    said = ''
    for wait in (60, 90):
        p = Page(b, 'harness.html?scn=' + scn)
        if p.until('window.__queryDone >= 1 && window.__HC_HIDES >= 1 && document.querySelectorAll(%s).length > 5' % json.dumps(rows), wait):
            p.ev('document.fonts.ready.then(function () { return 1; })', True); time.sleep(0.8); return p
        said = str(p.ev('JSON.stringify(window.__errors || [])'))[:300]; p.close()
    raise RuntimeError('the report "%s" never came up: %s' % (scn, said))
