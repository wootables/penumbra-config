# =============================================================================
# SEVERAL NOTES COLUMNS, suite "ncols" (2026-12-28): the page and the journal's own endpoint together.
#
# The page is the setup panel suite's (jsetup: the real main.js, its modules, styles and themes on the pick list suite's 36 rows), with the card
# view, the menus and the journal window (index.php's own) beside it. What it asks of manage_journal.php about notes and files goes over HTTP to
# loop.php: the build's own actions, lifted, on tables in SQLite. So a note written in a cell is read back as Oracle's answer would bring it.
# The rest (marks, values, the run) is answered by the stand-ins of the suites it is built on.
# =============================================================================
import base64, email.parser, email.policy, functools, http.server, json, os, re, shutil, subprocess, sys, threading, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
SUITES = os.path.dirname(HERE); sys.path.insert(0, HERE)
import mutants
def setup_suite(dir_, extra=()):
    """the setup panel suite without its run: Lab, Run, Page and the pick list suite's builder"""
    p = os.path.join(SUITES, 'jsetup', 'run.py'); src = open(p, encoding='utf-8').read(); src = src[:src.index('def main():')]
    g = {'__name__': 'jsetup_run', '__file__': os.path.abspath(p)}; old, sys.argv = sys.argv, ['run.py', '--dir', dir_] + list(extra)
    try: exec(compile(src, 'jsetup_run', 'exec'), g)
    finally: sys.argv = old
    return g

WHO = re.compile(r'^/w(\d+)/([a-z]+)(/.*)$')
# what a scenario asks of its page: vo (View Options as saved, whole), st (the rest of the saved report), pv (penumbra_vars), set (window's), rows
# (the pages share one origin: what the browser remembers for a scenario's user - the view as it was left - is that user's alone)
CFGJS = '''(function () { var P = location.pathname.split('/').slice(0, 3).join('/') + '|', L = window.localStorage, S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem, k = S.key, n = Object.getOwnPropertyDescriptor(S, 'length').get;
  function mine() { var o = [], i, x; for (i = 0; i < n.call(L); i++) { x = k.call(L, i); if (x.indexOf(P) === 0) o.push(x.slice(P.length)); } return o; }
  S.getItem = function (x) { return g.call(this, this === L ? P + x : x); }; S.setItem = function (x, v) { return s.call(this, this === L ? P + x : x, v); }; S.removeItem = function (x) { return r.call(this, this === L ? P + x : x); };
  S.key = function (i) { return this === L ? (i < mine().length ? mine()[i] : null) : k.call(this, i); }; Object.defineProperty(S, 'length', { configurable: true, get: function () { return this === L ? mine().length : n.call(this); } }); })();
(function () { var c = window.__NC, st = window.__STORED, k;
  if (c.vo) { st.viewOptions = {}; for (k in c.vo) st.viewOptions[k] = c.vo[k]; }
  for (k in c.st || {}) st[k] = c.st[k];
  for (k in c.pv || {}) window.penumbra_vars[k] = c.pv[k];
  for (k in c.set || {}) window[k] = c.set[k];
  if (c.rows != null) window.__queryResponse = { data: window.__rowsFixture.slice(0, c.rows) };
  window.__J.toggles = {}; window.__J.fields = {}; window.__NOFIELDS = false; })();'''
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
PHP = [os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'extension_dir=' + (PHPDIR + r'\ext').replace('\\', '/'), '-d', 'extension=mbstring']
class Worker:
    """one journal of its own (loop.php), for the pages of one scenario"""
    def __init__(self, app, tmp):
        self.app, self.lock, self.calls = app, threading.Lock(), []
        os.makedirs(tmp, exist_ok=True)
        self.p = subprocess.Popen([os.path.join(PHPDIR, 'php.exe'), '-n', '-c', os.path.join(PHPDIR, 'penumbra_tests', 'dbrestore', 'sqlite.ini'), '-d', 'extension=mbstring', '-d', 'extension=zip',
                                   os.path.join(HERE, 'loop.php'), app], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=dict(os.environ, NT_OUT=tmp.replace('\\', '/')))
        self.ready = False
    def _line(self):
        s = self.p.stdout.readline()
        if not s: raise RuntimeError('the journal behind the page ended')
        return json.loads(s.decode('utf-8'))
    def ask(self, **q):
        with self.lock:
            if not self.ready:
                a = self._line()
                if not a.get('ready'): raise RuntimeError('the journal behind the page did not start: ' + str(a)[:300])
                self.ready = True
            self.p.stdin.write((json.dumps(q) + '\n').encode()); self.p.stdin.flush()
            return self._line()
    def end(self):
        try: self.p.stdin.close(); self.p.wait(5)
        except Exception: self.p.kill()

def handler(lab):
    class H(http.server.SimpleHTTPRequestHandler):
        def handle(self):
            try: super().handle()
            except ConnectionError: pass   # the browser is gone, or changed its mind
        protocol_version = 'HTTP/1.1'
        def log_message(self, *a): pass
        def do_GET(self):
            m = WHO.match(self.path)
            if m: self.w, self.u, self.path = m.group(1), m.group(2), m.group(3)
            if m and self.path.startswith('/manage_journal.php'): return self.api('GET')
            ov = lab.over.get(self.w, {}).get(self.path.split('?')[0].rsplit('/', 1)[-1]) if m else None   # a planted break: this scenario's own copy of the script
            if ov is not None: self.send_response(200); self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(ov))); self.end_headers(); self.wfile.write(ov); return
            if m and self.path.startswith('/nccfg.js'):
                out = ('window.__NC = ' + json.dumps(lab.cfg.get((self.w, self.u)) or {}).replace('</', '<\\/') + ';' + CFGJS).encode()
                self.send_response(200); self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out); return
            super().do_GET()
        def do_POST(self):
            m = WHO.match(self.path)
            if not m or not m.group(3).startswith('/manage_journal.php'): return self.send_error(405)
            self.w, self.u, self.path = m.group(1), m.group(2), m.group(3); self.api('POST')
        def end_headers(self):
            self.send_header('Cache-Control', 'no-store'); super().end_headers()
        def api(self, method):
            raw = self.rfile.read(int(self.headers.get('Content-Length') or 0))
            w, user, adm = self.w, self.u, self.u == 'adm'
            get = {k: v[-1] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query, keep_blank_values=True).items()}
            body, post, files, ct = None, {}, {}, self.headers.get('Content-Type') or ''
            if ct.startswith('multipart/'):
                m = email.parser.BytesParser(policy=email.policy.HTTP).parsebytes(b'Content-Type: ' + ct.encode() + b'\r\n\r\n' + raw)
                for part in m.iter_parts():
                    n, fn = part.get_param('name', header='content-disposition'), part.get_filename(); data = part.get_payload(decode=True) or b''
                    if fn: files[n] = {'name': fn, 'type': part.get_content_type(), 'data': base64.b64encode(data).decode()}
                    else: post[n] = data.decode('utf-8')
            elif raw:
                try: body = json.loads(raw.decode('utf-8'))
                except ValueError: post = {k: v[-1] for k, v in urllib.parse.parse_qs(raw.decode('utf-8'), keep_blank_values=True).items()}
            act = get.get('action') or (body or {}).get('action') or post.get('action') or ''
            wk = lab.workers[w]
            if lab.hold.get(w) and act in lab.hold[w][0]: time.sleep(lab.hold[w][1])
            a = wk.ask(do='run', action=act, user=user, admin=adm, method=method, get=get, body=body, post=post, files=files)
            wk.calls.append({'act': act, 'user': user, 'get': get, 'body': body, 'post': post, 'files': list(files), 'code': a.get('code'), 'j': a.get('j'), 'thrown': a.get('thrown'), 'warn': a.get('warn'), 'none': a.get('none')})
            out = json.dumps(a['j']).encode() if a.get('j') is not None else base64.b64decode(a.get('out') or '')
            if a.get('thrown'): a['code'] = 500
            self.send_response(a.get('code') or 200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    return functools.partial(H, directory=lab.stage)

REACH = (b'getExportData', b'generateWysiwygHtml', b'createXlsxWorkbook', b'groupResultsByColumns', b'getPivotDataAsArray', b'penumbraNotesColsOf', b'penumbraCleanNotesMore', b'penumbraNotesWhoNames', b'show_text')
# what goes to the real endpoint; everything else to the stand-in of the suites below
REAL = 'notes_version|add|edit|delete|set_private|row_notes|row_notes_one|list|add_notes_bulk|import_notes|attachment|files_deleted|file_restore|file_details'
AJAX = ("  window.__realAjax = jQuery.ajax; window.__REALWAIT = 0;\n  jQuery.ajax = function (a, b) {\n    var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});\n    var url = String(opts.url || '');\n",
        "    if (/manage_journal\\.php/.test(url)) {\n      var ract = (/[?&]action=([a-z_]+)/.exec(url) || [])[1];\n"
        "      if (!ract && typeof opts.data === 'string') { try { ract = JSON.parse(opts.data).action; } catch (e) { } }\n"
        "      if (!ract && window.FormData && opts.data instanceof FormData) ract = opts.data.get('action');\n"
        "      if (/^(?:" + REAL + ")$/.test(ract || '')) { window.__ajaxLog.push(url); window.__REALWAIT++; var rx = window.__realAjax.call(jQuery, opts); rx.always(function () { setTimeout(function () { window.__REALWAIT--; }, 0); }); return rx; }\n    }\n")

def make_lab(g):
    Lab = g['Lab']
    class NLab(Lab):
        def __init__(self):
            super().__init__(())
            self.workers, self.hold, self.cfg, self.over, self.n = {}, {}, {}, {}, 0
            f, st = g['f'], self.stage
            for d, names in (('js', ('penumbra_journal.js', 'penumbra_bulkset.js')), ('css', ('penumbra_journal.css', 'penumbra_bulkset.css'))):
                os.makedirs(os.path.join(st, d), exist_ok=True)
                for n in names: shutil.copyfile(f(d + '/' + n), os.path.join(st, d, n))
            for n in ('js/penumbra_cellsel.js', 'js/penumbra_tiles.js', 'js/penumbra_colfmt.js', 'js/penumbra_palette.js'): shutil.copyfile(f(n), os.path.join(st, os.path.basename(n)))
            shutil.copyfile(os.path.join(HERE, 'nchelp.js'), os.path.join(st, 'nchelp.js')); shutil.copyfile(os.path.join(SUITES, 'xlsx', 'exceljs-4.4.0.min.js'), os.path.join(st, 'exceljs.min.js')); shutil.copyfile(os.path.join(g['DIR'], 'js', 'penumbra_repository.js'), os.path.join(st, 'penumbra_repository.js'))   # not on the page: the scenarios "lines" and "list" ask for them
            ix = open(f('index.php'), encoding='utf-8', errors='replace').read()
            a = ix.index('<div id="journalLightbox"'); lb = re.sub(r'<\?php.*?\?>', '', ix[a:ix.index('<!-- ================== VERSION HISTORY (report editors)', a)], flags=re.S)
            for name in [x for x in os.listdir(st) if re.fullmatch(r'harness(_.*)?\.html', x)]:
                h = open(os.path.join(st, name), encoding='utf-8').read()
                old = "  jQuery.ajax = function (a, b) {\n    var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});\n    var url = String(opts.url || '');\n"
                assert h.count(old) == 1, 'the fake server has changed'
                h = h.replace(old, AJAX[0] + AJAX[1])
                m = re.search(r'<script src="((?:\w+_)?main_jr\.js)"></script>', h); assert m
                h = h.replace(m.group(0), m.group(0) + '\n<script src="penumbra_cards.js"></script>\n<script src="penumbra_cellsel.js"></script>', 1)
                assert h.count('<script src="jquery-3.7.1.min.js"></script>') == 1
                h = h.replace('<script src="jquery-3.7.1.min.js"></script>', '<script src="nccfg.js"></script>\n<script src="jquery-3.7.1.min.js"></script>\n<script src="penumbra_tiles.js"></script>\n<script src="penumbra_colfmt.js"></script>')
                assert h.count('<body class="theme-default">') == 1   # the copy dialog's picker: main.js binds it as it loads
                h = h.replace('<body class="theme-default">', '<body class="theme-default">\n<button type="button" id="copyActionsBtn">Copy</button><div id="copyLightbox" style="display:none"><select id="copyColumnSelector"></select><input id="copyDelimiterInput" value=";"><input id="sqlTableNameInput"></div>')
                head, tail = h.rsplit('</body>', 1)   # the last one: the stand-ins hold a page of their own in a string
                h = head + lb + '\n<span id="journalBtnWrap"><button type="button" id="journalBtn">J</button></span><script src="nchelp.js"></script></body>' + tail
                open(os.path.join(st, 'nc' + name[7:]), 'w', encoding='utf-8').write(h)
            for name in [x for x in os.listdir(st) if x.endswith('main_jr.js')]:   # more of the app's own functions within the tests' reach
                p = os.path.join(st, name); t = open(p, 'rb').read(); old = b'"_pnbStateColName","_pnbScRows"'; assert t.count(old) == 1
                open(p, 'wb').write(t.replace(old, old + b''.join(b',"%s"' % n for n in REACH)))
            class Server(http.server.ThreadingHTTPServer): request_queue_size = 200; allow_reuse_address = False; daemon_threads = True
            self.web = Server(('127.0.0.1', 0), handler(self)); self.np = self.web.server_address[1]
            threading.Thread(target=self.web.serve_forever, daemon=True).start()
        def worker(self, mut=None):   # mut: a planted break of mutants.PAGE, in this scenario's script or in the endpoint behind it
            with self.lock: self.n += 1; w = str(self.n)
            app = g['DIR']
            if mut:
                rel, old, new = mutants.PAGE[mut][:3]; name = os.path.basename(rel)
                if name.endswith('.php'):
                    to = os.path.join(self.stage, 'app' + w); os.makedirs(to)
                    for x in os.listdir(app):
                        if x.endswith('.php'): shutil.copyfile(os.path.join(app, x), os.path.join(to, x))
                    mutants.plant(os.path.join(to, name), old, new, mut); app = to
                else:
                    served = 'main_jr.js' if name == 'main.js' else name
                    p = next(q for q in (os.path.join(self.stage, served), os.path.join(self.stage, 'js', served)) if os.path.isfile(q))
                    self.over[w] = {served: mutants.fit(mutants.read(p), old, new, mut).encode('utf-8', 'surrogateescape')}
            self.workers[w] = Worker(app, os.path.join(self.stage, 'w' + w)); return w
        def end(self):
            for x in self.workers.values(): x.end()
            self.web.shutdown(); super().end()
    return NLab()
