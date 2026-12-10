"""heatprint (databars's rig): a page of the app with the REAL main.js and css, its server stubbed (the links suite's harness), in headless Edge over CDP.
   The report has COLS columns and N rows of made-up text (or the rows given), so a table is as big as one likes. bigtab's rig, with
   a query string and rows of one's own.

   from rig import Rig
   with Rig(app_dir) as rig:
       tab = rig.open(name='flat', n=40, theme='theme-blueprint', qs='shade=V_AMOUNT%7Cbar', state={...})
       tab.js('...'); tab.shot('file.png')
       rig.put('main.css', text)      # what the next page gets (a mutant)
   Stages into %TEMP%\\pnb_hpr_* and removes it.
"""
import base64, http.server, importlib.util, json, os, re, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request
import websocket
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.dirname(HERE)
if not os.path.isdir(os.path.join(TESTS, 'links')):   # run from a copy outside the tests folder
    TESTS = os.environ.get('PNB_TESTS') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'R:\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'

spec = importlib.util.spec_from_file_location('links_mk_harness_hpr', os.path.join(TESTS, 'links', 'mk_harness.py'))
links = importlib.util.module_from_spec(spec)
spec.loader.exec_module(links)

WORDS = 'North Campus Review Grant Award Sponsor Protocol Animal Field Station Center Marine Forest Textile Energy Plant Soil Water Data Study Pilot Phase Trial Survey Model'.split()


def rows(n, cols):
    """n rows of cols columns: an id, names, amounts, dates, a status and text of different lengths; the first six are the fixture's own"""
    out = []
    for i in range(n):
        r = {'V_ID': 100001 + i, 'V_NAME': '%s %s %d' % (WORDS[i % 25], WORDS[(i * 7 + 3) % 25], i % 97), 'V_AMOUNT': (i * 7919) % 250000 + 0.5,
             'V_DATE': '2026-%02d-%02d' % (i % 12 + 1, i % 27 + 1), 'V_LINK': 'L%d' % i, 'V_STATUS': ('Open', 'Closed', 'Pending', 'Archived')[i % 4]}
        for c in range(6, cols):
            k = (i * 31 + c * 17) % 25
            r['X_COL%02d' % c] = ' '.join(WORDS[(k + j) % 25] for j in range(1 + (i + c) % 4)) if c % 3 else (i * 37 + c * 101) % 90000
        out.append(r)
    return out


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


class Rig:
    def __init__(self, app, keep=False, size='1500,900', args=()):
        self.app, self.keep, self.size, self.args = os.path.abspath(app), keep, size, list(args)   # args: switches for Edge, e.g. --disable-lcd-text (letters in grey, not ClearType)
        self.stage = tempfile.mkdtemp(prefix='pnb_hpr_')
        self.cfg = {}
        self.edge = None

    def put(self, name, s):
        open(os.path.join(self.stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)

    def read(self, rel):
        return open(os.path.join(self.app, rel), 'rb').read().decode('utf-8', 'surrogateescape')

    def php(self, *a):
        return subprocess.run([PHP, '-n'] + list(a), stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8', 'replace')

    def __enter__(self):
        html = links.build(self.read('index.php'))
        # the theme's variables, as index.php prints them in the head
        self.put('themes_print.php', "<?php require $argv[1]; if ($argv[2] === 'js') penumbra_emit_themes_js(); else penumbra_emit_theme_css();")
        self.put('themes.js', self.php(os.path.join(self.stage, 'themes_print.php'), os.path.join(self.app, 'themes_config.php'), 'js'))
        tcss = self.php(os.path.join(self.stage, 'themes_print.php'), os.path.join(self.app, 'themes_config.php'), 'css')
        if '<style' not in tcss: raise SystemExit('theme css: ' + tcss[:500])
        a = '<link rel="stylesheet" href="density.css">'
        if html.count(a) != 1: raise SystemExit('the harness has density.css x%d' % html.count(a))
        html = html.replace(a, a + '\n' + tcss + '\n<!--EXTRACSS-->')
        # the harness writes these two only for some of its own cases
        a = '<script src="page.js"></script>'
        if html.count(a) != 1: raise SystemExit('the harness has page.js x%d' % html.count(a))
        html = html.replace(a, '<link rel="stylesheet" href="penumbra_grouplist.css">\n<link rel="stylesheet" href="penumbra_cellsel.css">\n<script src="penumbra_grouplist.js"></script>\n<script src="penumbra_cellsel.js"></script>\n' + a)
        self.html = html
        self.put('harness.html', html)
        self.put('help_stub.js', 'window.__HELP_STUB = "";\n')
        for f in ('seed.js', 'page.js'): shutil.copyfile(os.path.join(TESTS, 'links', f), os.path.join(self.stage, f))
        for f in set(re.findall(r"loadScript\('js/(chart[\w.\-]+\.js)'", self.read('js/main.js'))) | {'penumbra_charts.js', 'penumbra_geo_us.js'}:
            shutil.copyfile(os.path.join(self.app, 'js', f), os.path.join(self.stage, f))
        for f in sorted(set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', html))):
            if not os.path.exists(os.path.join(self.stage, f)) and f != 'cfg.js':
                shutil.copyfile(os.path.join(self.app, 'css' if f.endswith('.css') else 'js', f), os.path.join(self.stage, f))
        for f in os.listdir(os.path.join(self.app, 'img')):
            p = os.path.join(self.app, 'img', f)
            if os.path.isfile(p): shutil.copyfile(p, os.path.join(self.stage, f))
        self.hp, self.dp = free_port(), free_port()
        lab = self

        class H(http.server.SimpleHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a): pass

            def do_GET(self):
                u = urllib.parse.urlsplit(self.path)
                base, name = os.path.basename(u.path), urllib.parse.unquote(u.path.split('/')[1]) if u.path.count('/') > 1 else ''
                if base == 'cfg.js':
                    b = ('window.__PVALL = %s;\n' % json.dumps({k: v['cfg'] for k, v in lab.cfg.items()})).encode()
                else:
                    f = os.path.join(lab.stage, base)
                    if not os.path.isfile(f):
                        self.send_response(404); self.send_header('Content-Length', '0'); self.end_headers(); return
                    b = open(f, 'rb').read()
                    if base == 'harness.html':
                        b = b.replace(b'<!--EXTRACSS-->', ('<style>#saveStateLightbox{display:none !important}</style><style id="labExtra">%s</style>' % lab.cfg.get(name, {}).get('css', '')).encode())
                self.send_response(200)
                ext = base.rsplit('.', 1)[-1]
                self.send_header('Content-Type', {'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'css': 'text/css; charset=utf-8', 'svg': 'image/svg+xml',
                                                  'png': 'image/png', 'jpg': 'image/jpeg', 'woff2': 'font/woff2'}.get(ext, 'application/octet-stream'))
                self.send_header('Content-Length', str(len(b)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                self.wfile.write(b)

        class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
            daemon_threads = True

            def handle_error(self, *a): pass

        self.srv = S(('127.0.0.1', self.hp), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.edge = subprocess.Popen([EDGE, '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions', '--hide-scrollbars'] + self.args + [
                                      '--user-data-dir=' + os.path.join(self.stage, 'p'), '--window-size=' + self.size, '--remote-debugging-port=%d' % self.dp, '--remote-allow-origins=*', 'about:blank'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(150):
            try: self.jget('version'); break
            except Exception: time.sleep(0.2)
        else: raise SystemExit('Edge did not answer')
        return self

    def __exit__(self, *a):
        try: self.srv.shutdown()
        except Exception: pass
        if self.edge:
            subprocess.run(['taskkill', '/T', '/F', '/PID', str(self.edge.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if not self.keep:
            for _ in range(10):
                shutil.rmtree(self.stage, ignore_errors=True)
                if not os.path.exists(self.stage): break
                time.sleep(0.5)
        else: print('kept', self.stage)

    def jget(self, p, m='GET'):
        return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/%s' % (self.dp, p), method=m), timeout=10).read() or b'null')

    def open(self, name, n=60, cols=6, theme=None, state=None, css='', body='', role='editor', rows_sel='all', answer=None, ls=None, qs='', view=None):
        st = {'rowsPerPage': rows_sel, 'visibleColumns': ['#'] + list(range(cols))}
        if theme: st['theme'] = theme
        st.update(state or {})
        self.cfg[name] = {'cfg': {'role': role, 'n': n, 'state': st, 'ls': ls or {}, 'body': body, 'answer': answer if answer is not None else {'data': rows(n, cols)}}, 'css': css}
        t = Tab(self)
        if view: t.call('Emulation.setDeviceMetricsOverride', dict({'deviceScaleFactor': 1, 'mobile': False}, **view))
        t.go(name, 'id=lrfix' + (('&' + qs) if qs else ''))
        return t


class Tab:
    def __init__(self, lab):
        self.lab = lab
        self.t = lab.jget('new?about:blank', 'PUT'); self.n = 0
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=240, suppress_origin=True)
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
        if r.get('exceptionDetails'): raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'].get('text'))[:900])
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
        self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s/harness.html%s' % (self.lab.hp, cfg, ('?' + qs) if qs else '')})
        if not self.wait('document.readyState === "complete" && !!window.LK'): raise RuntimeError('the page did not load')
        if not self.js('LK.settled()'): raise RuntimeError('the page did not settle: ' + json.dumps(self.js('LK.state()'))[:900] + ' errors ' + json.dumps(self.js('LK.errors()'))[:700])

    def shot(self, path, clip=None):
        p = {'format': 'png'}
        if clip: p['clip'] = dict(clip, scale=clip.get('scale', 1))
        b = base64.b64decode(self.call('Page.captureScreenshot', p)['data'])
        open(path, 'wb').write(b)
        return path

    def cost(self, k=2000):
        """microseconds per forced size lookup: something small is written before each read, as a page's own code does; and what a read costs when nothing changed"""
        return self.js('''(function () {
          var d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;visibility:hidden'; document.body.appendChild(d);
          var x = 0, i, t, k = %d, best = [1e9, 1e9];
          document.body.offsetWidth;
          for (var r = 0; r < 5; r++) {
            t = performance.now(); for (i = 0; i < k; i++) x += document.body.offsetWidth; t = (performance.now() - t) * 1000 / k; if (t < best[0]) best[0] = t;
            t = performance.now(); for (i = 0; i < k; i++) x += getComputedStyle(d).width.length; t = (performance.now() - t) * 1000 / k; if (t < best[1]) best[1] = t;
          }
          d.remove();
          return { read: +best[0].toFixed(2), style: +best[1].toFixed(2) };
        })()''' % k)

    def pinned(self):
        """how many boxes have a background fixed to the window, by kind"""
        return self.js('''(function () {
          var out = {}, all = document.querySelectorAll('body, body *'), i;
          for (i = 0; i < all.length; i++) {
            var cs = getComputedStyle(all[i]);
            if (cs.backgroundImage === 'none' || cs.backgroundAttachment.indexOf('fixed') < 0 || !all[i].getClientRects().length) continue;
            var t = all[i].closest('#resultsTable, #pivotResultTable, #groupedResultsContainer table'), k = all[i].tagName.toLowerCase() + (t ? ' in ' + (t.id || 'group table') + ' ' + (all[i].closest('thead, tbody, tfoot') || { tagName: '' }).tagName.toLowerCase() : (all[i].id ? '#' + all[i].id : ''));
            out[k] = (out[k] || 0) + 1;
          }
          return out;
        })()''')

    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.lab.dp, self.t['id']), timeout=10).read()
        except Exception: pass
