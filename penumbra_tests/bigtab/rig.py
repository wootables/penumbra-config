# bigtab: a page of the app as large as one likes. The links suite's harness (the REAL main.js, its server stubbed) with the report's
# own columns and N rows of made-up text, every stylesheet the page links, the themes' own variables and the pictures, in headless Edge.
#   with Rig(app_dir) as rig:
#       p = rig.open(n=760, cols=19, theme='theme-blueprint', state={...}); p.js('BT.pins()'); p.shot(); p.close()
# Stages into %TEMP%\pnb_btb_* and removes it. rig.put('main.css', text): what the next page gets.
import base64, http.server, importlib.util, io, json, os, re, shutil, socket, socketserver, subprocess, tempfile, threading, time, urllib.parse, urllib.request
import websocket
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.dirname(HERE)
if not os.path.isdir(os.path.join(TESTS, 'links')):   # run from a copy outside the tests folder
    TESTS = os.environ.get('PNB_TESTS') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'R:\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
_spec = importlib.util.spec_from_file_location('links_mk_harness_bt', os.path.join(TESTS, 'links', 'mk_harness.py'))
links = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(links)

WORDS = 'North Campus Review Grant Award Sponsor Protocol Animal Field Station Center Marine Forest Textile Energy Plant Soil Water Data Study Pilot Phase Trial Survey Model'.split()

INSIDE = '@@HTML<table>%s<tbody><tr><td>%s</td><td>%d</td></tr><tr><td>%s</td><td>%d</td></tr></tbody></table>'


def rows(n, cols, empty=(), inside=None):
    """n rows of that many columns: the fixture's own six (an ID, a name, an amount, a date, a small and a big group, one of four states), then numbers and
    text of different lengths; the columns numbered in `empty` hold nothing, the one numbered `inside` a small HTML table in each cell, every eighth with a heading"""
    out = []
    for i in range(n):
        r = {'V_ID': 100001 + i, 'V_NAME': '%s %s %d' % (WORDS[i % 25], WORDS[(i * 7 + 3) % 25], i % 97), 'V_AMOUNT': (i * 7919) % 250000 + 0.5,
             'V_DATE': '2026-%02d-%02d' % (i % 12 + 1, i % 27 + 1), 'V_LINK': 'A few' if i % 40 == 0 else 'Many', 'V_STATUS': ('Open', 'Closed', 'Pending', 'Archived')[i % 4]}
        for c in range(6, cols):
            k = (i * 31 + c * 17) % 25
            r['X_COL%02d' % c] = INSIDE % ('<thead><tr><th>Who</th><th>Part</th></tr></thead>' * (i % 8 == 0), WORDS[k], i, WORDS[k - 9], 100 - i % 100) if c == inside else '' if c in empty else ' '.join(WORDS[(k + j) % 25] for j in range(1 + (i + c) % 4)) if c % 3 else (i * 37 + c * 101) % 90000
        out.append(r)
    return out


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close()
    return p


class Rig:
    def __init__(self, app, keep=False):
        self.app, self.keep, self.cfg, self.n = os.path.abspath(app), keep, {}, 0
        self.edges = {}            # ClearType letters or grey ones: an Edge of each, started when a page asks for it
        self.stage = tempfile.mkdtemp(prefix='pnb_btb_')

    def put(self, name, s): open(os.path.join(self.stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)
    def read(self, rel): return open(os.path.join(self.app, rel), 'rb').read().decode('utf-8', 'surrogateescape')

    def __enter__(self):
        html = links.build(self.read('index.php'))
        self.put('themes_print.php', "<?php require $argv[1]; if ($argv[2] === 'js') penumbra_emit_themes_js(); else penumbra_emit_theme_css();")
        php = lambda what: subprocess.run([PHP, '-n', os.path.join(self.stage, 'themes_print.php'), os.path.join(self.app, 'themes_config.php'), what],
                                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8', 'replace')
        self.put('themes.js', php('js')); tcss = php('css')
        if '<style' not in tcss: raise SystemExit('the themes were not read: ' + tcss[:400])
        for old, new in (('<link rel="stylesheet" href="density.css">', '<link rel="stylesheet" href="density.css">\n' + tcss + '\n<style>#saveStateLightbox { display: none !important; }</style>'),
                         ('<script src="page.js"></script>', '<script src="page.js"></script>\n<script src="bt_page.js"></script>')):
            if html.count(old) != 1: raise SystemExit('the links harness has %s x%d' % (old, html.count(old)))
            html = html.replace(old, new)
        for f in ('penumbra_cellsel', 'penumbra_grouplist'):      # cell selection and the List layout: the harness writes them for some of its own cases only
            for tag in ('<script src="%s.js"></script>' % f, '<link rel="stylesheet" href="%s.css">' % f):
                if not re.search('(?m)^' + re.escape(tag), html): html = html.replace('<script src="page.js"></script>', tag + '\n<script src="page.js"></script>')
        self.put('harness.html', html)
        self.put('help_stub.js', 'window.__HELP_STUB = "";\n')
        for f in ('seed.js', 'page.js'): shutil.copyfile(os.path.join(TESTS, 'links', f), os.path.join(self.stage, f))
        shutil.copyfile(os.path.join(HERE, 'page.js'), os.path.join(self.stage, 'bt_page.js'))
        need = set(re.findall(r"loadScript\('js/(chart[\w.\-]+\.js)'", self.read('js/main.js'))) | {'penumbra_charts.js', 'penumbra_geo_us.js'} | set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', html))
        for f in sorted(need - {'cfg.js'}):
            if not os.path.exists(os.path.join(self.stage, f)): shutil.copyfile(os.path.join(self.app, 'css' if f.endswith('.css') else 'js', f), os.path.join(self.stage, f))
        for f in os.listdir(os.path.join(self.app, 'img')):
            p = os.path.join(self.app, 'img', f)
            if os.path.isfile(p): shutil.copyfile(p, os.path.join(self.stage, f))
        self.port = free_port(); rig = self

        class H(http.server.BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'
            def log_message(self, *a): pass
            def do_GET(self):
                f = os.path.basename(urllib.parse.urlsplit(self.path).path)
                if f == 'cfg.js': b = ('window.__PVALL = %s;\n' % json.dumps(rig.cfg)).encode()
                elif os.path.isfile(os.path.join(rig.stage, f)): b = open(os.path.join(rig.stage, f), 'rb').read()
                else: self.send_response(404); self.send_header('Content-Length', '0'); self.end_headers(); return
                self.send_response(200)
                self.send_header('Content-Type', {'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'css': 'text/css; charset=utf-8', 'svg': 'image/svg+xml',
                                                  'png': 'image/png', 'jpg': 'image/jpeg', 'woff2': 'font/woff2'}.get(f.rsplit('.', 1)[-1], 'application/octet-stream'))
                self.send_header('Content-Length', str(len(b))); self.send_header('Cache-Control', 'no-store'); self.end_headers()
                self.wfile.write(b)

        class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
            daemon_threads = True
            def handle_error(self, *a): pass
        self.srv = S(('127.0.0.1', self.port), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    def edge(self, cleartype):
        if cleartype not in self.edges:
            port = free_port()
            proc = subprocess.Popen([EDGE, '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions', '--hide-scrollbars',
                                     '--user-data-dir=' + os.path.join(self.stage, 'p%d' % cleartype), '--window-size=1500,900', '--remote-debugging-port=%d' % port, '--remote-allow-origins=*']
                                    + ([] if cleartype else ['--disable-lcd-text']) + ['about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            self.edges[cleartype] = (proc, port)
            for _ in range(150):
                try: self.ask(port, 'version'); break
                except Exception: time.sleep(0.2)
            else: raise SystemExit('Edge did not answer')
        return self.edges[cleartype][1]

    def ask(self, port, what, method='GET'):
        return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/%s' % (port, what), method=method), timeout=10).read() or b'null')

    def open(self, n=60, cols=6, theme='theme-blueprint', rows_sel='all', state=None, empty=(), inside=None, cleartype=False, watch=0):
        self.n += 1; name = 'p%d' % self.n
        st = dict({'rowsPerPage': rows_sel, 'visibleColumns': ['#'] + list(range(cols)), 'theme': theme}, **(state or {}))
        self.cfg = {name: {'role': 'editor', 'n': n, 'state': st, 'ls': {}, 'body': '', 'answer': {'data': rows(n, cols, empty, inside)}, 'watch': watch}}      # watch: page.js, watch(over), from before the first row
        return Page(self, self.edge(cleartype), name)

    def __exit__(self, *a):
        try: self.srv.shutdown(); self.srv.server_close()
        except Exception: pass
        for proc, port in self.edges.values(): subprocess.run(['taskkill', '/T', '/F', '/PID', str(proc.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if self.keep: print('kept: ' + self.stage); return
        for _ in range(20):
            shutil.rmtree(self.stage, ignore_errors=True)
            if not os.path.exists(self.stage): break
            time.sleep(0.5)


class Page:
    def __init__(self, rig, port, name):
        self.rig, self.port, self.n = rig, port, 0
        self.t = rig.ask(port, 'new?about:blank', 'PUT')
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=240, suppress_origin=True)
        for m, p in (('Page.enable', {}), ('Runtime.enable', {}), ('Network.enable', {}), ('Network.setCacheDisabled', {'cacheDisabled': True}), ('Emulation.setFocusEmulationEnabled', {'enabled': True})): self.call(m, p)
        self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s/harness.html?id=lrfix' % (rig.port, name)})
        for _ in range(600):
            try:
                if self.js('document.readyState === "complete" && !!window.LK && !!window.BT'): break
            except RuntimeError: pass
            time.sleep(0.1)
        else: raise RuntimeError('the page did not load')
        if not self.js('LK.settled()'): raise RuntimeError('the page did not settle: ' + json.dumps(self.js('LK.errors()'))[:500])

    def call(self, m, p=None):
        self.n += 1; i = self.n
        self.ws.send(json.dumps({'id': i, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == i:
                if 'error' in r: raise RuntimeError(r['error'].get('message'))
                return r.get('result', {})

    def js(self, expr):
        r = self.call('Runtime.evaluate', {'expression': '(async () => { const r = await (%s); return JSON.stringify(r === undefined ? null : r); })()' % expr, 'awaitPromise': True, 'returnByValue': True, 'userGesture': True})
        if r.get('exceptionDetails'): raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'].get('text'))[:700])
        v = r.get('result', {}).get('value')
        return json.loads(v) if v is not None else None

    def shot(self):
        return Image.open(io.BytesIO(base64.b64decode(self.call('Page.captureScreenshot', {'format': 'png'})['data']))).convert('RGB')

    def point(self, x, y):
        """the mouse there; a real one, as :hover wants it"""
        self.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'none'}); self.js('LK.sleep(350)')

    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.port, self.t['id']), timeout=10).read()
        except Exception: pass
