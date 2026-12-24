# =============================================================================
# ROWSAVE, the page half (2026-12-23): js/penumbra_rowsave.js and its hooks in main.js
#
# The REAL main.js, penumbra_fields.js and penumbra_rowsave.js in headless Edge, on the scratchrows harness with index.php's
# own View Options tab in it. query.php is stubbed as there; a request to plugins/forms/ is a real jQuery one, to this file's
# server, which answers what the scenario says (status, headers, body, a dropped connection, a wait).
#   py -3 -I page.py [--src BUILD_DIR] [--app APP_DIR] [--only SCN,SCN] [--mutants | --mutant NAME[,NAME]] [--control]
#                    [--shots DIR] [--workers N]
# --e2e PHP_DIR [--mysql DIR] [--mydata DIR]: plugins/forms/ and query.php go to the server half's stage instead: the real scripts,
# over SQLite and (e2eocc) over a MySQL of the suite's own with OCC's tables (mydb.py).
# Stages into %TEMP%\pnb_rowsave_*; writes nothing to the app's folder.
# =============================================================================
import base64, functools, http.client, http.server, json, mimetypes, os, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import websocket
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mydb, stage as S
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
SHOTS = opt('--shots'); E2E = opt('--e2e'); MYSQL = opt('--mysql', mydb.BASE); MYDATA = opt('--mydata'); WORKERS = int(opt('--workers', '4'))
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
    out = out[:j] + '\r\ntry { window.__T_STATE = buildStateObject; } catch (e) { window.__T_ERR = String(e); }\r\ntry { window.__T_FORSAVE = _pnbStateForSave; } catch (e) { window.__T_ERR = String(e); }\r\nwindow.__T_SET = function (k, v) { if (k === "snap") isViewingSnapshot = v; else if (k === "imp") isViewingImportedFile = v; else if (k === "enc") currentReportIsEncrypted = v; };\r\n})();' + out[j + 3:]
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
    rep('<script src="main_hc.js"></script>', '<script src="penumbra_a11y.js"></script>\n<script src="main_hc.js"></script>')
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
def fill(d, texts):
    for name, key in (('main_hc.js', 'main'), ('main.css', 'css'), ('penumbra_rowsave.js', 'rs'), ('penumbra_rowsave.css', 'rscss')):
        t = hook(texts[key]) if key == 'main' else texts[key]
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
        self.p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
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
                v = call('Runtime.evaluate', {'expression': 'window.__SHOT ? "SHOT:" + window.__SHOT : window.__TYPE ? "TYPE:" + window.__TYPE : window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
                if v and v.startswith('TYPE:'):
                    for ch in v[5:]:
                        k = {'key': ch, 'text': ch, 'code': 'Digit' + ch, 'windowsVirtualKeyCode': ord(ch)}
                        call('Input.dispatchKeyEvent', dict(k, type='keyDown')); call('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': ch, 'code': 'Digit' + ch, 'windowsVirtualKeyCode': ord(ch)})
                    call('Runtime.evaluate', {'expression': 'window.__TYPE = null'}); continue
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
    texts = {'main': read_b(pick(os.path.join('js', 'main.js'))), 'css': read_b(pick(os.path.join('css', 'main.css'))),
             'rs': read_b(pick(os.path.join('js', 'penumbra_rowsave.js'))), 'rscss': read_b(pick(os.path.join('css', 'penumbra_rowsave.css')))}
    if CONTROL: texts['rs'] = '/* control: the module left out */'
    scns = [s for s in CHK if bool(E2E) == s.startswith('e2e') and (not s.startswith('shot') or SHOTS)]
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
        edge = Edge(top)
        # each scenario at an address of its own (*.localhost is this computer): the harness clears localStorage as a page starts,
        # and on one shared address it cleared what a page beside it had just stored (a prompt's answer)
        url = lambda srv, s: 'http://%s.localhost:%d/harness.html?scn=%s&id=%s' % (s, srv.server_address[1], s, 'occ' if s == 'e2eocc' or s.startswith('shot') else 'people')
        if ONE or ALL:
            names = ONE.split(',') if ONE else list(MUTANTS); ok = bad = 0
            def one(m):   # each fault has a site of its own: the big files are hard links, only what differs is written
                md = os.path.join(top, 'm_' + m); os.makedirs(md)
                for f in os.listdir(d):
                    if f not in ('main_hc.js', 'main.css', 'penumbra_rowsave.js', 'penumbra_rowsave.css'): os.link(os.path.join(d, f), os.path.join(md, f))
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
        for x in servers:
            try: x.shutdown()
            except Exception: pass
        if php: php.stop()
        if my: my.stop()
        pnbserve.end(top)   # this run's browser, all of its processes, and the folder

if __name__ == '__main__': sys.exit(1 if main() else 0)
