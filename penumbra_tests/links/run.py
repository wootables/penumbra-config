# =============================================================================
# links - the parameters of a link, 2026-12-07 (linkfix: the twenty link bugs), 2026-12-08 (linkfix3: twenty more)
#   py -3 run.py [--app DIR] [--control] [--mutants | --mutant NAME,NAME [--wide PREFIX,PREFIX]] [--scn S,S] [--show] [--php-only | --page-only]
# 1. test_links.php: the address put right on the server (penumbra_link.php), the one list of the app's own names, the API's answers, dates.
#    dates.py: about 100 ways to write a date, read by the page's own reader and by the server's: the same day, or asked for.
# 2. The page: headless Edge over CDP on the pagerview harness (the REAL main.js, unhooked, its server stubbed). A link is opened as it
#    stands: /CASE/harness.html?<the link>, with penumbraLinkHead()'s answer for that address first in the head, as index.php has it.
#    dash.py (its cases y3-*): a dashboard's page, the answers in its address.
# Stages into %TEMP%\pnb_lnk_*; writes nothing to the webroot. --app DIR: the app under test (default: live).
# --control = the files BEFORE the newest round (--app with the app of git 9caaaef): every check of that round (new = 3) must be red there and
#   every other one green; a check marked None belongs to no round, and the control leaves it out (2026-12-20, suitefix).
# --mutants: one part of the fix undone at a time (mutants.py); the checks named there must turn red. --show prints every page's whole state.
# --wide: a breakage runs every case whose name starts so, not only those it names: which checks catch it.
# =============================================================================
import base64, http.server, json, os, re, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request, zlib
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dash, dates, mk_harness
from cases import CASES, ORDER
CASES.update(dash.CASES); ORDER += dash.ORDER
from mutants import MUTANTS

APP = r'R:\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
app = os.path.abspath(opt('--app', APP))
one_mutant = opt('--mutant')
wide = opt('--wide')
all_mutants = flag('--mutants')
control = flag('--control')
show = flag('--show')
scn_only = opt('--scn')
php_only, page_only = flag('--php-only'), flag('--page-only')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
def read_t(rel): return open(os.path.join(app, rel), 'rb').read().decode('utf-8', 'surrogateescape')

# ---- the stage and its server --------------------------------------------------------------------------------------------
stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_lnk_'))
def put(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)
def php(*a):
    return subprocess.run([PHP, '-n'] + list(a), stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8', 'replace')
php_app = app      # where the pages' own PHP is taken from: the app, or its copy with one breakage in it
def php_copy():
    d = os.path.join(stage, 'app')
    if not os.path.isdir(d):
        os.makedirs(os.path.join(d, 'js')); shutil.copytree(os.path.join(app, 'help'), os.path.join(d, 'help'))
        for f in [f for f in os.listdir(app) if f.endswith('.php')] + ['js/main.js', 'js/penumbra_tiles.js', 'js/penumbra_dashboard.js'] + ['js/' + f for f in os.listdir(os.path.join(app, 'js')) if f.startswith('moment')]:
            shutil.copyfile(os.path.join(app, f), os.path.join(d, f))
    return d
heads = {}
def link_head(qs):      # what index.php prints first in the head for this address
    if qs not in heads:
        if not os.path.exists(os.path.join(php_app, 'penumbra_link.php')): return ''
        o = php(os.path.join(HERE, 'test_links.php'), php_app, '--call', base64.b64encode(json.dumps({'qs': qs, 'fn': 'penumbraLinkHead', 'args': [], 'api': False}).encode()).decode())
        heads[qs] = json.loads(o)['out']
    return heads[qs]
def fill_stage():
    html = mk_harness.build(read_t('index.php'))
    # the Settings panel's theme list as index.php prints it (the fixture's own has two)
    put('themes_list.php', "<?php require $argv[1]; echo penumbra_render_theme_options('', true, true);")
    html, n = re.subn(r'(<select id="spThemeSelector"[^>]*>).*?(</select>)', lambda m: m.group(1) + php(os.path.join(stage, 'themes_list.php'), os.path.join(app, 'themes_config.php')) + m.group(2), html, flags=re.S)
    if n != 1 or 'theme-ember' not in html: raise SystemExit('the theme list of the Settings panel: %d' % n)
    put('harness.html', html)
    put('help_stub.js', 'window.__HELP_STUB = "";\n')
    for f in ('seed.js', 'page.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
    put('penumbra_journal.js', 'window.PenumbraJournal = { open: function () { window.__journal = (window.__journal || 0) + 1; } };'); put('penumbra_journal.css', '')   # (linkfix3 #17) a stand-in that counts
    put('themes_print.php', "<?php require $argv[1]; penumbra_emit_themes_js();")
    put('themes.js', php(os.path.join(stage, 'themes_print.php'), os.path.join(app, 'themes_config.php')))
    if 'PENUMBRA_THEME_IDS' not in open(os.path.join(stage, 'themes.js'), encoding='utf-8').read(): raise SystemExit('themes.js: ' + open(os.path.join(stage, 'themes.js'), encoding='utf-8').read()[:600])
    extra = {}
    for name in ORDER:
        for i, s in enumerate(CASES[name]['steps']):
            if isinstance(s[2], tuple) and s[2][0] == 'open' and s[2][1]: extra['%s~%d' % (name, i)] = s[2][1]
    put('cfg.js', 'window.__PVALL = %s;\n' % json.dumps(dict({k: v['cfg'] for k, v in CASES.items()}, **extra)))
    for f in set(re.findall(r"loadScript\('js/(chart[\w.\-]+\.js)'", read_t('js/main.js'))) | {'penumbra_charts.js', 'penumbra_geo_us.js'}: shutil.copyfile(os.path.join(app, 'js', f), os.path.join(stage, f))   # full screen loads them
    for f in os.listdir(os.path.join(app, 'js')):      # ...and these for an Excel or a PDF file
        if re.match(r'(exceljs|jspdf|xlsx|pako|purify)', f): shutil.copyfile(os.path.join(app, 'js', f), os.path.join(stage, f))
    for f in ('js/penumbra_palette.js', 'css/penumbra_palette.css'): shutil.copyfile(os.path.join(app, f), os.path.join(stage, os.path.basename(f)))   # its stub loads them
    for d in dash.FILES:
        for f in dash.FILES[d]: shutil.copyfile(os.path.join(app, d, f), os.path.join(stage, f))
    for f in sorted(set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', html))):
        if not os.path.exists(os.path.join(stage, f)):
            shutil.copyfile(os.path.join(app, 'css' if f.endswith('.css') else 'js', f), os.path.join(stage, f))

class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        f = os.path.join(stage, os.path.basename(u.path)); name = u.path.strip('/').split('/')[0]
        if name in dash.CASES and f.endswith('.php'):
            code, b, ctype = dash.answer(name, os.path.basename(f), u.query, link_head(u.query) if f.endswith('dashboard.php') else '', php_app, php, HERE)
            b = b.encode('utf-8')
            self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(b))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(b); return
        if not os.path.isfile(f):
            self.send_response(404); self.send_header('Content-Length', '0'); self.end_headers(); return
        b = open(f, 'rb').read()
        late = CASES[name]['cfg'].get('late') if name in CASES else None      # a script that takes its time: [a part of its name, seconds]
        if late and late[0] in os.path.basename(f): time.sleep(late[1])
        if f.endswith('harness.html'): b = b.replace(b'<!--LINKHEAD-->', link_head(u.query).encode('utf-8'))
        self.send_response(200)
        self.send_header('Content-Type', {'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'css': 'text/css; charset=utf-8'}.get(f.rsplit('.', 1)[-1], 'application/octet-stream'))
        self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(b)
socketserver.TCPServer.request_queue_size = 256   # python keeps 5: too few when several browsers start together (_lib\README.md)
class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
edge = None
def start():
    global edge
    threading.Thread(target=S(('127.0.0.1', hp), H).serve_forever, daemon=True).start()
    edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions',
                             '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900', '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(150):
        try: jget('version'); return
        except Exception: time.sleep(0.2)
    raise SystemExit('Edge did not answer')
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/%s' % (dp, p), method=m), timeout=10).read() or b'null')

class Tab:
    def __init__(self):
        self.t = jget('new?about:blank', 'PUT'); self.n = 0
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=180, suppress_origin=True)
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
        if r.get('exceptionDetails'): raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'].get('text'))[:600])
        v = r.get('result', {}).get('value')
        return json.loads(v) if v is not None else None
    def click(self, sel):   # (2026-12-20, suitefix) a click as the reader's own (CDP input: the page sees isTrusted), not a script's; False when nothing shows
        # The harness keeps its stand-in Save dialog open (display:block: in the app's CSS a cover over the whole page), so a reader's click
        # goes through that one; anything else over the element fails the step and names what lies there.
        at = self.js('(() => { const e = document.querySelector(%s); if (!e || !e.getClientRects().length) return null; e.scrollIntoView({block: "center", inline: "center", behavior: "instant"}); const s = document.getElementById("saveStateLightbox"); if (s) s.style.pointerEvents = "none"; const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y); return [x, y, !!t && e.contains(t), t ? (t.id || t.tagName) + "." + String(t.className) : null]; })()' % json.dumps(sel))
        if not at: return False
        try:
            if not at[2]: raise RuntimeError('a click on %s would land on %s, which lies over it' % (sel, at[3]))
            self.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': at[0], 'y': at[1]})
            for t in ('mousePressed', 'mouseReleased'): self.call('Input.dispatchMouseEvent', {'type': t, 'x': at[0], 'y': at[1], 'button': 'left', 'clickCount': 1})
        finally:
            self.js('(() => { const s = document.getElementById("saveStateLightbox"); if (s) s.style.pointerEvents = ""; return 1; })()')
        return True
    def wait(self, expr, sec=60):
        t = time.time()
        while time.time() - t < sec:
            try:
                if self.js(expr): return True
            except Exception: pass
            time.sleep(0.1)
        return False
    def go(self, cfg, qs):
        if cfg in dash.CASES:
            self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s/dashboard.php?%s' % (hp, cfg, qs)}); time.sleep(0.3)
            if not self.wait('document.readyState === "complete" && location.pathname.indexOf(%s) === 0 && %s' % (json.dumps('/' + cfg + '/'), dash.READY), 40): raise RuntimeError('the dashboard did not load: ' + json.dumps(self.js(dash.SEE))[:900])
            time.sleep(0.3); return
        self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s/harness.html%s' % (hp, cfg, ('?' + qs) if qs else '')})
        if not self.wait('document.readyState === "complete" && !!window.LK && location.pathname.indexOf(%s) === 0' % json.dumps('/' + cfg + '/')): raise RuntimeError('the page did not load')
        for _ in range(5):   # a link that goes on to another address takes the page away under the question
            try: calm = self.js('LK.settled()'); break
            except RuntimeError as e:
                if not re.search('navigated|context|LK is not defined', str(e)): raise
                self.wait('document.readyState === "complete" && !!window.LK')
        else: raise RuntimeError('the page went on and on')
        if not calm: raise RuntimeError('the page did not settle: ' + json.dumps(self.js('LK.state()'))[:1200] + ' errors ' + json.dumps(self.js('LK.errors()'))[:700])
    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, self.t['id']), timeout=10).read()
        except Exception: pass

# What is wanted: a value compared as it is; a compiled pattern looks inside the text (or inside the list's items, joined by a line end);
# ('not', x) must differ / must not be found; ('every', [...]) all of them; a dict compares its own keys
def fits(got, want):
    if isinstance(want, tuple) and want and want[0] == 'not': return not fits(got, want[1])
    if isinstance(want, tuple) and want and want[0] == 'every': return all(fits(got, w) for w in want[1])
    if isinstance(want, re.Pattern): return want.search('\n'.join(str(x) for x in got) if isinstance(got, list) else '' if got is None else str(got)) is not None
    if isinstance(want, dict) and isinstance(got, dict): return all(fits(got.get(k), v) for k, v in want.items())
    return got == want
def say(w): return ' and '.join(str(say(x)) for x in w[1]) if isinstance(w, tuple) and w[0] == 'every' else 'not ' + str(say(w[1])) if isinstance(w, tuple) else '/' + w.pattern + '/' if isinstance(w, re.Pattern) else {k: say(v) for k, v in w.items()} if isinstance(w, dict) else w
def differs(got, want):
    if isinstance(want, dict) and isinstance(got, dict): return {k: [got.get(k), say(v)] for k, v in want.items() if not fits(got.get(k), v)}
    return {} if fits(got, want) else {'': [got, say(want)]}

def run_case(name):
    c, out, tab = CASES[name], [], Tab()
    see = dash.SEE if 'dash' in c else 'LK.state()'
    try:
        tab.go(name, c['qs'])
        if show: print('   %s opened %s' % (name, json.dumps(tab.js(see))))
        for i, (check, new, do, want) in enumerate(c['steps']):
            if isinstance(do, tuple) and do[0] == 'value': got = tab.js(do[1])
            elif isinstance(do, tuple) and do[0] == 'open':
                tab.go(('%s~%d' % (name, i)) if do[1] else name, do[2]); got = tab.js('LK.state()')
            elif isinstance(do, tuple) and do[0] == 'made':      # the link that a button of the page has copied, opened by somebody else (nothing kept in their browser)
                link = tab.js('window.__clip') or ''
                tab.js('[localStorage.clear(), sessionStorage.clear()].length')
                tab.go(name, link.split('?', 1)[-1]); got = tab.js('LK.state()')
            elif isinstance(do, tuple) and do[0] == 'trusted':   # (2026-12-20, suitefix) the reader's own click on it, where it shows (a build before linkhold draws no card)
                if tab.click(do[1]): tab.js('(async () => { await LK.sleep(250); return LK.settled(); })()')
                got = tab.js(see)
            else:
                if do: tab.js(do if 'dash' in c else '(async () => { await (%s); await LK.sleep(250); return LK.settled(); })()' % do)
                got = tab.js(see)
            d = differs(got, want)
            if show: print('   %s.%s %s' % (name, check, json.dumps(got)))
            out.append(('%s.%s' % (name, check), not d, new, 'got / wanted %s%s' % (json.dumps(d), ('   ' + json.dumps(got)[:700]) if '' not in d else '') if d else ''))
        err = tab.js('window.__err' if 'dash' in c else 'LK.errors()')
        out.append((name + '.noErrors', not err, c['cfg'].get('alerted', False), json.dumps(err)[:600] if err else ''))
    except Exception as e:
        if control: out += [('%s.%s' % (name, c['steps'][i][0]), False, c['steps'][i][1], str(e)[:700]) for i in range(len(out), len(c['steps']))]   # the old page never got there
        else: out.append((name + '.ran', False, None, str(e)[:1600]))   # the page itself broke: never counts as a check that caught something
    finally:
        tab.close()
    return out

def apply_mutant(name):
    edits, must = MUTANTS[name]
    texts = {}
    for rel, old, new in edits:
        s = texts.get(rel) or read_t(rel)
        for a in (old, old.replace('\n', '\r\n')):
            if s.count(a) == 1: s = s.replace(a, new.replace('\n', '\r\n') if '\r\n' in a else new); break
        else: raise SystemExit('mutant %s: its text is there x%d: %r' % (name, s.count(old), old[:90]))
        texts[rel] = s
    return texts, must
def server_red(texts, must):      # test_links.php, or the table of dates.py, on a copy of the app's PHP with the one file changed: which of its checks are red
    d = php_copy()
    for rel, t in texts.items(): open(os.path.join(d, rel), 'wb').write(t.encode('utf-8', 'surrogateescape'))
    try:
        if must[0].startswith('dates.'): return [a for a, good, _, _ in dates.check(d) if not good]
        o = php(os.path.join(HERE, 'test_links.php'), d)
    finally:
        for rel in texts: shutil.copyfile(os.path.join(app, rel), os.path.join(d, rel))
    if 'TOTAL pass=' not in o: return ['server.ran']
    said = [l[8:].split('   got ')[0] for l in o.splitlines() if l.startswith('  FAIL  ')]
    return [x for x in must if x[8:] in said]
def is_server(name): return MUTANTS[name][1][0].startswith(('server: ', 'dates.'))

rc = 1
try:
    print('under test: %s%s' % (app, ' (control)' if control else ''))
    n_pass = n_fail = 0; failed = []; res = []
    if not page_only and not (all_mutants or one_mutant):
        o = php(os.path.join(HERE, 'test_links.php'), app)
        m = re.search(r'TOTAL pass=(\d+) fail=(\d+)', o)
        if control: print('server half (control): %s' % (m.group(0) if m else o[-800:]))
        else:
            for l in o.splitlines():
                if not l.startswith('TOTAL'): print(l[:900])
            if m: n_pass += int(m.group(1)); n_fail += int(m.group(2))
            else: n_fail += 1; print(o[-1500:])
            if not m or int(m.group(2)): failed.append('server')
            print('server half: pass=%s fail=%s' % (m.group(1), m.group(2)) if m else 'server half: did not finish', flush=True)
    if not page_only and not (all_mutants or one_mutant):      # every spelling of a date, read by the page and by the server (dates.py)
        ds = dates.check(app)
        res += [(a, good, 3 if new else None, d) for a, good, new, d in ds]
        for a, good, new, d in ds:
            if not good and not control: print('  FAIL  %s   %s' % (a, d[:260]))
        print('dates: pass=%d fail=%d' % (len([1 for x in ds if x[1]]), len([1 for x in ds if not x[1]])), flush=True)
    if not php_only and not (one_mutant and all(is_server(m) for m in one_mutant.split(','))):
        fill_stage(); start()
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else [m for m in MUTANTS if not (page_only if is_server(m) else php_only)]):
            texts, must = apply_mutant(m); res = []
            if is_server(m): red = server_red(texts, must)
            else:
                at = {rel: os.path.join(php_copy(), rel) if rel.endswith('.php') else os.path.join(stage, os.path.basename(rel)) for rel in texts}
                if any(rel.endswith('.php') for rel in texts): php_app = php_copy(); heads.clear()
                for rel, s in texts.items(): open(at[rel], 'wb').write(s.encode('utf-8', 'surrogateescape'))
                res = [r for c in ([c for c in ORDER if c.startswith(tuple(wide.split(',')))] if wide else sorted({x.split('.')[0] for x in must}, key=ORDER.index)) for r in run_case(c)]
                for rel in texts: shutil.copyfile(os.path.join(app, rel), at[rel])
                if php_app != app: php_app = app; heads.clear()
                red = [a for a, p, _, _ in res if not p]
            dead = [a for a in red if a.endswith('.noErrors') and a not in must]      # red for another reason than the one meant
            good = not dead and all(x in red for x in must)
            ok += good; bad += not good
            print('  %s  mutant %-18s red: %s%s' % ('PASS' if good else 'FAIL', m, ', '.join(red), '' if good else '   MISSED ' + ', '.join(x for x in must if x not in red)), flush=True)
            if not good: print('        ' + ' | '.join('%s %s' % (a, d) for a, p, _, d in res if not p and (a in dead or a.endswith('.ran')))[:900])
        print('SUMMARY mutants caught=%d missed=%d' % (ok, bad))
        rc = 0 if not bad else 1
    else:
        for name in ([] if php_only else scn_only.split(',') if scn_only else ORDER):
            t0 = time.time(); r = run_case(name); res += r
            for a, p, new, d in r: print('  %s  %-32s %s' % ('PASS' if p else 'FAIL', a, d[:1800]), flush=True)
            if show: print('   (%s %.1f s)' % (name, time.time() - t0))
        failed += [a for a, p, _, _ in res if not p]
        n_fail += len([1 for _, p, _, _ in res if not p]); n_pass += len([1 for _, p, _, _ in res if p])
        print('TOTAL pass=%d fail=%d   failed: %s' % (n_pass, n_fail, ' '.join(failed)))
        if control:
            green = [a for a, p, new, _ in res if new == 3 and p]
            red = [a for a, p, new, _ in res if new != 3 and new is not None and not p]
            print('CONTROL: new checks green without the fix (unexpected): %s' % (' '.join(green) or 'none'))
            print('CONTROL: other checks red without the fix (unexpected): %s' % (' '.join(red) or 'none'))
            rc = 0 if res and not green and not red else 1
        else: rc = 0 if n_pass and not n_fail else 1
    print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED'))
finally:
    pnbserve.end(stage)
sys.exit(rc)
