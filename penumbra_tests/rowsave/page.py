# =============================================================================
# ROWSAVE, the page half (2026-12-23): js/penumbra_rowsave.js and its hooks in main.js
#
# The REAL main.js, penumbra_fields.js and penumbra_rowsave.js in headless Edge, on the scratchrows harness with index.php's
# own View Options tab in it. query.php is stubbed as there; a request to plugins/forms/ is a real jQuery one, to this file's
# server, which answers what the scenario says (status, headers, body, a dropped connection, a wait).
#   py -3 -I page.py [--src BUILD_DIR] [--app APP_DIR] [--only SCN,SCN] [--mutants | --mutant NAME[,NAME]] [--control]
#                    [--shots DIR] [--workers N] [--firefox] [--still]     (the installed Firefox, headless, one scenario at a time; with reduced motion on)
# --e2e PHP_DIR [--mysql DIR] [--mydata DIR]: plugins/forms/ and query.php go to the server half's stage instead: the real scripts,
# over SQLite and (e2eocc) over a MySQL of the suite's own with OCC's tables (mydb.py).
# Stages into %TEMP%\pnb_rowsave_*; writes nothing to the app's folder.
# =============================================================================
import base64, functools, http.client, http.server, json, mimetypes, os, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor
import websocket
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mydb, stage as S
import pnblift
from stage import pnbserve

EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
args = sys.argv[1:]
def opt(n, d=None):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
SRC = opt('--src', LIVE); APP = opt('--app', LIVE)
ONLY = opt('--only'); ONE = opt('--mutant'); ALL = flag('--mutants'); CONTROL = flag('--control')
FOX = flag('--firefox'); STILL = flag('--still'); SHOTS = opt('--shots'); E2E = opt('--e2e'); MYSQL = opt('--mysql', mydb.BASE); MYDATA = opt('--mydata'); WORKERS = int(opt('--workers', '4'))
RIG = os.path.join(HERE, '..', 'scratchrows', 'harness.html')
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js', 'show-hint.js', 'foldcode.js',
        'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js', 'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js',
        'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_colwidths.js']
def pick(rel):
    p = os.path.join(SRC, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

# scenario: its checks (page_driver.js)
exec(open(os.path.join(HERE, 'page_checks.py'), encoding='utf-8').read())

def hook(src):   # as the scratchrows suite: when a run has drawn, and the rows it drew
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '\r\ntry { window.__T_STATE = buildStateObject; } catch (e) { window.__T_ERR = String(e); }\r\ntry { window.__T_CLONE = penumbraCloneForExport; } catch (e) { window.__T_ERR = String(e); }\r\ntry { window.__T_FORSAVE = _pnbStateForSave; } catch (e) { window.__T_ERR = String(e); }\r\nwindow.__T_SET = function (k, v) { if (k === "snap") isViewingSnapshot = v; else if (k === "imp") isViewingImportedFile = v; else if (k === "enc") currentReportIsEncrypted = v; };\r\n})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')

def rig(texts):
    h = open(RIG, encoding='utf-8').read()
    def rep(old, new):
        nonlocal h
        if h.count(old) != 1: raise SystemExit('harness anchor x%d: %r' % (h.count(old), old[:80]))
        h = h.replace(old, new)
    # index.php's View Options tab, without its PHP
    ix = read_b(pick('index.php')).replace('\r\n', '\n')
    a = ix.index('        <div id="view-options-tab">'); b = ix.index('        <?php if ($canScheduleLoadedReport): ?>', a)
    vo = re.sub(r'<\?php.*?\?>', '', ix[a:b], flags=re.S)
    if '<?' in vo: raise SystemExit('PHP left in the View Options tab')
    rep('<title>scratchrows</title>', '<title>rowsave</title>')
    rep('<input id="reportTitle" value=""><input id="reportSubtitle" value="">', '')
    rep('<div class="view-options-grid" style="display:none"><input type="checkbox" id="viewOptionAddRows" checked></div>', '<div id="zzVO">' + vo + '</div>')
    rep('<link rel="stylesheet" href="penumbra_colwidths.css">', '<link rel="stylesheet" href="penumbra_colwidths.css">\n<link rel="stylesheet" href="penumbra_fields.css">\n<link rel="stylesheet" href="penumbra_rowsave.css">')
    # what occ_add_person.php says it takes, for the pictures of its settings
    occ = [{'name': n.upper(), 'as': a, 'note': t.strip()} for n, a, t in re.findall(r'^ \* @column (\w+) (text|date|yesno)([^\n]*)', read_b(pick(os.path.join('plugins', 'forms', 'occ_add_person.php'))).replace('\r\n', '\n'), re.M)]
    rep('<script src="jquery-3.7.1.min.js"></script>', '<script>window.__OCC_COLUMNS = ' + json.dumps(occ) + ';</script>\n<script src="page_fixture.js"></script>\n<script src="jquery-3.7.1.min.js"></script>')
    rep("  jQuery.ajax = function (a, b) {\n    var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});\n    var url = String(opts.url || '');\n",
        "  var __realAjax = jQuery.ajax;\n  jQuery.ajax = function (a, b) {\n    var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});\n    var url = String(opts.url || '');\n"
        "    var mine = window.__myAjax(__realAjax, opts, url); if (mine) return mine;\n")
    # the app's accessibility layer, before main.js as on the site: it gives a new dialog its focus, 30 ms after it opened
    rep('<script src="main_hc.js"></script>', '<script src="penumbra_a11y.js"></script>\n<script src="penumbra_daybox.js"></script>\n<script src="main_hc.js"></script>')   # (2026-12-25, daybox2) the date boxes' own file
    rep('<script src="driver.js"></script>', '<script src="penumbra_fields.js"></script>\n<script src="penumbra_rowsave.js"></script>\n<script src="page_driver.js"></script>')
    return h

def write_stage(d, texts):
    for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(d, f))
    for f in ('density.css', 'penumbra_colwidths.css', 'penumbra_fields.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(d, f))
    for f in ('penumbra_fields.js', 'penumbra_a11y.js'): shutil.copyfile(pick(os.path.join('js', f)), os.path.join(d, f))
    open(os.path.join(d, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
    for f in ('page_fixture.js', 'page_driver.js', 'list_cases.json'): shutil.copyfile(os.path.join(HERE, f), os.path.join(d, f))
    open(os.path.join(d, 'harness.html'), 'w', encoding='utf-8', newline='\n').write(rig(texts))
    fill(d, texts)
# the files a planted fault can be in: (the name on the stage, its key in texts, the file in the app)
FILES = [('main_hc.js', 'main', 'js/main.js'), ('penumbra_daybox.js', 'day', 'js/penumbra_daybox.js'), ('main.css', 'css', 'css/main.css'), ('penumbra_rowsave.js', 'rs', 'js/penumbra_rowsave.js'), ('penumbra_rowsave.css', 'rscss', 'css/penumbra_rowsave.css'),
         ('penumbra_tiles.js', 'tiles', 'js/penumbra_tiles.js'), ('penumbra_bulkset.js', 'bulk', 'js/penumbra_bulkset.js'), ('penumbra_palette.js', 'pal', 'js/penumbra_palette.js'), ('dash_piece.js', 'dash', 'js/penumbra_dashboard.js')]
def dash_piece(t):   # the dashboard's refresh, which nothing outside that file can reach: its two functions, with the rest of the page made up
    return ('window.__dashTick = function (DASH, refreshed) {\nvar refreshTimer = null, _refreshPaused = false, editMode = false, _tileLastRefresh = {}, cdEndsAt = 0, cdTotal = 0, tick = null;\n'
            'function stopCountdown() {}\nfunction armCountdown() {}\nfunction tileEffRefresh() { return 30; }\nfunction refreshTile($t, t) { refreshed.push(t.id); }\nfunction setInterval(f) { tick = f; return 1; }\nvar $ = window.jQuery;\n'
            + pnblift.lift(t, 'typingInFrame') + '\n' + pnblift.lift(t, 'scheduleAutoRefresh') + '\nscheduleAutoRefresh();\nreturn tick;\n};\n')
def fill(d, texts):
    for name, key, rel in FILES:
        t = hook(texts[key]) if key == 'main' else dash_piece(texts[key]) if key == 'dash' else texts[key]
        open(os.path.join(d, name), 'wb').write(t.encode('utf-8', 'surrogateescape'))

class Handler(http.server.SimpleHTTPRequestHandler):
    php = None
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        return self.rfile.read(n) if n else b''
    def passes(self): return self.php and (self.path.split('?')[0].lstrip('/').startswith('plugins/forms/') or self.path.split('?')[0] == '/query.php')
    def to_php(self, body):
        c = http.client.HTTPConnection('127.0.0.1', self.php, timeout=30)
        h = {k: v for k, v in self.headers.items() if k.lower() not in ('host', 'connection', 'accept-encoding')}
        c.request(self.command, self.path, body, h)
        r = c.getresponse(); data = r.read()
        self.send_response(r.status)
        for k, v in r.getheaders():
            if k.lower() in ('content-type', 'x-penumbra-auth', 'set-cookie'): self.send_header(k, v)
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data); c.close()
    def do_GET(self):
        if self.passes(): return self.to_php(None)
        super().do_GET()
    def do_POST(self):
        body = self.body()
        if self.passes(): return self.to_php(body)
        say = json.loads(base64.b64decode(self.headers.get('X-Test-Reply') or 'e30=').decode('utf-8'))
        if say.get('wait'): time.sleep(say['wait'] / 1000.0)
        if say.get('drop'):   # no answer at all: the connection closes
            self.close_connection = True
            try: self.connection.shutdown(socket.SHUT_RDWR)
            except OSError: pass
            return
        data = say.get('body', '').encode('utf-8')
        # what came over the wire, for the check of the request itself
        data = data.replace(b'%%WIRE%%', json.dumps(json.dumps({'type': self.headers.get('Content-Type'), 'csrf': self.headers.get('X-Penumbra-Csrf'), 'body': body.decode('utf-8')})).encode('utf-8')[1:-1])
        self.send_response(say.get('status', 200))
        self.send_header('Content-Type', say.get('type', 'application/json; charset=utf-8'))
        for k, v in (say.get('headers') or {}).items(): self.send_header(k, v)
        self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256; allow_reuse_address = False; daemon_threads = True
    def handle_error(self, request, client_address): pass   # a page closed mid-request

def serve(d, php=None):
    mimetypes.init()
    H = type('H', (Handler,), {'php': php})
    s = Server(('127.0.0.1', 0), functools.partial(H, directory=d))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

class Edge:
    def __init__(self, d):
        s = socket.socket(); s.bind(('127.0.0.1', 0)); self.port = s.getsockname()[1]; s.close()
        env = {k: v for k, v in os.environ.items() if k.upper() != '__COMPAT_LAYER'}   # headless Edge gives nothing under it
        self.p = subprocess.Popen([EDGE, '--headless=new'] + (['--force-prefers-reduced-motion'] if STILL else []) + ['--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
            '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-breakpad', '--no-service-autorun', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
            '--user-data-dir=' + os.path.join(d, 'p'), '--window-size=1500,900', '--remote-debugging-port=%d' % self.port, '--remote-allow-origins=*', 'about:blank'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
        for _ in range(150):
            try: self.get('/json/version'); return
            except Exception: time.sleep(0.2)
        raise SystemExit('Edge did not start')
    def get(self, p, m='GET'):
        return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (self.port, p), method=m), timeout=15).read().decode())
    def run(self, url, scn, wait=60):
        t = self.get('/json/new?about:blank', 'PUT')
        ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=wait, suppress_origin=True)
        n = [0]
        def call(m, p=None):
            n[0] += 1
            ws.send(json.dumps({'id': n[0], 'method': m, 'params': p or {}}))
            while True:
                r = json.loads(ws.recv())
                if r.get('id') == n[0]: return r.get('result', {})
        try:
            call('Network.enable'); call('Network.setCacheDisabled', {'cacheDisabled': True})
            call('Emulation.setFocusEmulationEnabled', {'enabled': True})
            call('Emulation.setDeviceMetricsOverride', {'width': 1500, 'height': 900, 'deviceScaleFactor': 1, 'mobile': False})
            call('Page.navigate', {'url': url})
            t0 = time.time()
            while time.time() - t0 < wait:
                time.sleep(0.1)
                v = call('Runtime.evaluate', {'expression': 'window.__SHOT ? "SHOT:" + window.__SHOT : window.__CDP ? "CDP:" + window.__CDP : window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
                if v and v.startswith('CDP:'):   # what a hand does: [[Input..., what], ...] (page_driver.js: keys, hit, mouse, wheel)
                    for m, p in json.loads(v[4:]):
                        if m.startswith(('Input.', 'Emulation.')): call(m, p)
                    call('Runtime.evaluate', {'expression': 'window.__CDP = null'}); continue
                if v and v.startswith('SHOT:'):
                    if SHOTS:
                        clip = json.loads(call('Runtime.evaluate', {'expression': 'JSON.stringify(window.__SHOTCLIP || null)', 'returnByValue': True})['result']['value'])
                        p = {'format': 'png'}
                        if clip: p['clip'] = dict(clip, scale=1)
                        open(os.path.join(SHOTS, v[5:] + '.png'), 'wb').write(base64.b64decode(call('Page.captureScreenshot', p)['data']))
                    call('Runtime.evaluate', {'expression': 'window.__SHOT = null'}); continue
                if v: return json.loads(v)
            return {'fatal': 'no result in %d s' % wait}
        except Exception as e: return {'fatal': 'browser: %s' % e}
        finally:
            try: ws.close()
            except Exception: pass
            try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.port, t['id']), timeout=10).read()
            except Exception: pass

class Fox:
    """The same in the installed Firefox: headless, a profile of its own, every address but this computer's cut off (a dead proxy)."""
    EXE = r'C:\Program Files\Mozilla Firefox\firefox.exe'
    PREFS = {'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': 9, 'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': 9, 'network.proxy.no_proxies_on': 'localhost, 127.0.0.1, .localhost',
             'network.proxy.allow_hijacking_localhost': False, 'app.update.auto': False, 'app.update.enabled': False, 'app.update.disabledForTesting': True, 'browser.shell.checkDefaultBrowser': False,
             'datareporting.policy.dataSubmissionEnabled': False, 'toolkit.telemetry.enabled': False, 'toolkit.telemetry.server': 'data:,', 'network.captive-portal-service.enabled': False, 'network.connectivity-service.enabled': False,
             'browser.safebrowsing.malware.enabled': False, 'browser.safebrowsing.phishing.enabled': False, 'browser.safebrowsing.downloads.enabled': False, 'services.settings.server': 'data:,#remote-settings-dummy/v1',
             'extensions.update.enabled': False, 'extensions.getAddons.cache.enabled': False, 'browser.startup.homepage': 'about:blank', 'browser.startup.page': 0, 'startup.homepage_welcome_url': 'about:blank',
             'browser.aboutwelcome.enabled': False, 'browser.newtabpage.enabled': False, 'network.dns.disablePrefetch': True, 'network.prefetch-next': False, 'signon.rememberSignons': False, 'remote.prefs.recommended': True,
             'focusmanager.testmode': True, 'ui.prefersReducedMotion': int(STILL), 'intl.accept_languages': 'en-US', 'browser.cache.disk.enable': False, 'browser.cache.memory.enable': False, 'browser.sessionhistory.max_total_viewers': 0,
             'dom.disable_beforeunload': True, 'dom.min_background_timeout_value': 4, 'dom.timeout.enable_budget_timer_throttling': False}
    KEYS = {'Tab': '\uE004', 'Enter': '\uE007', 'Escape': '\uE00C', 'ArrowDown': '\uE015', 'ArrowUp': '\uE013', 'ArrowRight': '\uE014', 'ArrowLeft': '\uE012', 'Backspace': '\uE003', 'Delete': '\uE017', 'F9': '\uE039'}
    MODS = [(1, '\uE00A'), (2, '\uE009'), (8, '\uE008')]   # Alt, Ctrl, Shift, as the driver's bits
    def __init__(self, d):
        prof = os.path.join(d, 'fox'); os.makedirs(prof); open(os.path.join(prof, 'user.js'), 'w').write(''.join('user_pref(%s, %s);\n' % (json.dumps(k), json.dumps(v)) for k, v in self.PREFS.items()))
        s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); self.n = 0; self.lock = threading.Lock()
        self.p = subprocess.Popen([self.EXE, '--headless', '--no-remote', '--new-instance', '--profile', prof, '--remote-debugging-port', str(port), 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                  env=dict(os.environ, MOZ_CRASHREPORTER_DISABLE='1', MOZ_DISABLE_AUTO_SAFE_MODE='1'))
        for _ in range(200):
            try: self.ws = websocket.create_connection('ws://127.0.0.1:%d/session' % port, timeout=60, suppress_origin=True); break
            except Exception: time.sleep(0.25)
        else: raise SystemExit('Firefox did not start')
        print('Firefox ' + self.call('session.new', {'capabilities': {'alwaysMatch': {'unhandledPromptBehavior': {'default': 'accept'}}}})['capabilities'].get('browserVersion', '?'))
    def call(self, m, p):
        self.n += 1; i = self.n; self.ws.send(json.dumps({'id': i, 'method': m, 'params': p}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == i:
                if r.get('type') == 'error': raise RuntimeError(m + ': ' + r.get('error', '') + ' ' + r.get('message', '')[:300])
                return r['result']
    def stop(self):
        try: self.call('session.end', {}); self.ws.close()
        except Exception: pass
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(self.p.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); self.p.wait(15); time.sleep(1)   # with its own children, before the folder goes
    def hand(self, ctx, list):   # Input.dispatchKeyEvent / dispatchMouseEvent, Emulation.setDeviceMetricsOverride
        keys, mouse = [], []
        for m, p in list:
            if m == 'Emulation.setDeviceMetricsOverride': self.call('browsingContext.setViewport', {'context': ctx, 'viewport': {'width': p['width'], 'height': p['height']}, 'devicePixelRatio': 1})
            elif m == 'Input.dispatchKeyEvent':
                v = self.KEYS.get(p['key'], p['key']); mods = [k for bit, k in self.MODS if p.get('modifiers', 0) & bit]
                keys += [{'type': 'keyUp', 'value': v}] + [{'type': 'keyUp', 'value': k} for k in reversed(mods)] if p['type'] == 'keyUp' else [{'type': 'keyDown', 'value': k} for k in mods] + [{'type': 'keyDown', 'value': v}]
            elif m == 'Input.dispatchMouseEvent':
                if p['type'] == 'mouseWheel': self.call('input.performActions', {'context': ctx, 'actions': [{'type': 'wheel', 'id': 'w', 'actions': [{'type': 'scroll', 'x': int(p['x']), 'y': int(p['y']), 'deltaX': int(p.get('deltaX', 0)), 'deltaY': int(p.get('deltaY', 0))}]}]})
                else: mouse.append({'type': 'pointerMove', 'x': int(p['x']), 'y': int(p['y'])} if p['type'] == 'mouseMoved' else {'type': 'pointerDown' if p['type'] == 'mousePressed' else 'pointerUp', 'button': 0})
        if keys: self.call('input.performActions', {'context': ctx, 'actions': [{'type': 'key', 'id': 'k', 'actions': keys}]})
        if mouse: self.call('input.performActions', {'context': ctx, 'actions': [{'type': 'pointer', 'id': 'm', 'actions': mouse}]})
    def js(self, ctx, x): return self.call('script.evaluate', {'expression': x, 'target': {'context': ctx}, 'awaitPromise': False})['result'].get('value')
    def run(self, url, scn, wait=90):
        with self.lock:   # one session, and the keys go to the tab in front
            ctx = None
            try:
                ctx = self.call('browsingContext.create', {'type': 'tab'})['context']
                self.call('browsingContext.setViewport', {'context': ctx, 'viewport': {'width': 1500, 'height': 900}, 'devicePixelRatio': 1}); self.call('browsingContext.activate', {'context': ctx})
                self.call('browsingContext.navigate', {'context': ctx, 'url': url, 'wait': 'none'}); t0 = time.time()
                while time.time() - t0 < wait:
                    time.sleep(0.1)
                    v = self.js(ctx, 'window.__SHOT ? "SHOT:" + window.__SHOT : window.__CDP ? "CDP:" + window.__CDP : window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null')
                    if v and v.startswith('CDP:'): self.hand(ctx, json.loads(v[4:])); self.js(ctx, 'window.__CDP = null'); continue
                    if v and v.startswith('SHOT:'):
                        if SHOTS:
                            clip = json.loads(self.js(ctx, 'JSON.stringify(window.__SHOTCLIP || null)')); p = {'context': ctx}
                            if clip: p['clip'] = {'type': 'box', 'x': clip['x'], 'y': clip['y'], 'width': clip['width'], 'height': clip['height']}
                            open(os.path.join(SHOTS, v[5:] + '-fox.png'), 'wb').write(base64.b64decode(self.call('browsingContext.captureScreenshot', p)['data']))
                        self.js(ctx, 'window.__SHOT = null'); continue
                    if v: return json.loads(v)
                return {'fatal': 'no result in %d s' % wait}
            except Exception as e: return {'fatal': 'browser: %s' % e}
            finally:
                try: self.call('browsingContext.close', {'context': ctx})
                except Exception: pass

def judge(s, r):
    out = []
    if r.get('fatal') and not r.get('chk'): return [('F-' + s, False, r['fatal'][:600])]
    out.append(('E-' + s, not r.get('errors') and not r.get('fatal'), 'errors %s %s' % (r.get('errors'), (r.get('fatal') or '')[:500])))
    chk = r.get('chk') or {}
    for c in CHK[s]:
        v = chk.get(c)
        out.append(('L-%s-%s' % (s, c), v is True, '%s   info %s' % (v, json.dumps((r.get('info') or {}).get(c, r.get('info')))[:900])))
    for c in chk:
        if c not in CHK[s]: out.append(('L-%s-%s' % (s, c), False, 'not in page_checks.py'))
    return out

def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        old, new = (x.replace('\n', '\r\n') if '\r\n' in t[f] else x for x in (old, new))
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

def main():
    texts = {key: read_b(pick(rel.replace('/', os.sep))) for name, key, rel in FILES}
    if CONTROL: texts['rs'] = '/* control: the module left out */'
    scns = [s for s in CHK if bool(E2E) == s.startswith('e2e') and (not s.startswith('shot') or SHOTS)]
    if FOX: scns = [s for s in scns if s != 'touch']   # its driver has no fingers
    if SHOTS: scns = [s for s in scns if s.startswith('shot')]
    if ONLY:
        scns = ONLY.split(',')
        bad = [s for s in scns if s not in CHK]
        if bad: raise SystemExit('unknown scenario ' + ' '.join(bad))
    if SHOTS: os.makedirs(SHOTS, exist_ok=True)
    t0 = time.time(); top = tempfile.mkdtemp(prefix='pnb_rsp_'); php = my = occ = None; servers = []; edge = None
    try:
        d = os.path.join(top, 'site'); os.makedirs(d); write_stage(d, texts)
        if E2E:
            st = os.path.join(top, 'php'); S.build(st, SRC, APP); shutil.copyfile(os.path.join(HERE, 'query_stub.php'), os.path.join(st, 'query.php'))
            if 'e2eocc' in scns:
                my = mydb.My(MYSQL, S.php_cmd(E2E), MYDATA); occ = my.occ('occ_page'); S.logins(st, {'occ': (occ.dsn(), 'occ_form', 'form-pw')})
                open(os.path.join(st, 'occ_source.json'), 'w').write(json.dumps({'occ': {'driver': 'mysql', 'host': '127.0.0.1', 'port': my.port, 'database': 'occ_page', 'user': 'occ_read', 'pass': 'read-pw', 'tables': ['PERSONAL_INFO']}}))
            php = S.Srv(st, E2E)
        edge = Fox(top) if FOX else Edge(top)
        # each scenario at an address of its own (*.localhost is this computer): the harness clears localStorage as a page starts,
        # and on one shared address it cleared what a page beside it had just stored (a prompt's answer)
        # (statelink: the report comes in the address, packed as the page packs it)
        link = urllib.parse.quote(base64.b64encode(zlib.compress(json.dumps({'query': 'SELECT * FROM PENUMBRA_FORM_TEST', 'reportTitle': 'From a link', 'viewOptions': {'saveScripts': [S.entry(1, 'test_add.php', label='Slipped in')]}}).encode())), safe='')
        url = lambda srv, s: 'http://%s.localhost:%d/harness.html?scn=%s&%s' % (s, srv.server_address[1], s, 'state=' + link if s == 'statelink' else '' if s == 'blank' else 'id=' + ('occ' if s == 'e2eocc' or s.startswith('shot') else 'people'))
        if ONE or ALL:
            names = ONE.split(',') if ONE else list(MUTANTS); ok = bad = 0
            def one(m):   # each fault has a site of its own: the big files are hard links, only what differs is written
                md = os.path.join(top, 'm_' + m); os.makedirs(md)
                for f in os.listdir(d):
                    if f not in [x[0] for x in FILES]: os.link(os.path.join(d, f), os.path.join(md, f))
                fill(md, mutate(texts, m)); srv = serve(md); servers.append(srv)
                red = [a for s in MUTANTS[m][2] for a, p, _ in judge(s, edge.run(url(srv, s), s)) if not p]
                srv.shutdown(); shutil.rmtree(md, ignore_errors=True)
                return m, [x for x in MUTANTS[m][1] if x not in red], red
            for m in names: mutate(texts, m)   # every anchor first: a stale one stops the run before it starts
            with ThreadPoolExecutor(WORKERS) as ex:
                for m, missed, red in ex.map(one, names):
                    ok += not missed; bad += bool(missed)
                    print('  %s  %-14s must turn red: %s   [red: %s]' % ('FAIL' if missed else 'PASS', m, ' '.join(MUTANTS[m][1]), ' '.join(red)[:260]), flush=True)
            print('MUTANTS caught=%d missed=%d  (%.0f s)' % (ok, bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN'))
            return bool(bad)
        srv = serve(d, php.port if php else None); servers.append(srv)
        with ThreadPoolExecutor(1 if E2E else WORKERS) as ex: res = [x for s, r in zip(scns, ex.map(lambda s: edge.run(url(srv, s), s), scns)) for x in judge(s, r)]
        if occ:   # and what is in OCC's tables now
            got = occ.q("SELECT last_name, first_name, ps_id, unit_id, dob, supervisor, middle_initial, unity_id, separation, rcvd_acf, rcvd_acf_date, waived, acf_comments, amt_billed FROM personal_info p JOIN animal_contact a USING (person_id) WHERE person_id NOT IN (11, 13, 14) ORDER BY person_id")
            day = time.strftime('%Y-%m-%d'); want = [('Baker', ' Tom ', '4455', '3', None, '', '', '', None, '1', day, '0', '', '0.00'), ('Lovelace', 'Ada', '000555123', '4', '1985-12-10', "Kit O'Dell", '', '', None, '1', day, '0', 'Uses "N95" & gloves', '0.00')]
            res.append(('T-e2eocc-tables', got == want and occ.q('SELECT COUNT(*) FROM personal_info') == [('5',)], json.dumps([got, want])))
        for a, p, info in res:
            if not p: print('  FAIL  %-34s %s' % (a, info))
        red = [a for a, p, _ in res if not p]
        print('TOTAL %d checks in %d scenarios, %d red  (%.0f s)' % (len(res), len(scns), len(red), time.time() - t0))
        if CONTROL:
            held = [a for a, p, _ in res if p and a.startswith('L-') and a not in HOLDS_WITHOUT]
            print('CONTROL: hold without the module: %s' % (' '.join(held) or 'none')); print('RESULT: ' + ('RED' if held or not red else 'GREEN')); return bool(held or not red)
        print('RESULT: ' + ('RED' if red else 'GREEN')); return bool(red)
    finally:
        if FOX and edge: edge.stop()
        for x in servers:
            try: x.shutdown()
            except Exception: pass
        if php: php.stop()
        if my: my.stop()
        pnbserve.end(top)   # this run's browser, all of its processes, and the folder

if __name__ == '__main__': sys.exit(1 if main() else 0)
