# The real report list: js/penumbra_repository.js in index.php's own shell for it, every style sheet in the order the app loads them, all its themes; the server is page.js's. Real keys, real pointer, in Edge or in the installed Firefox.
import os, re, shutil, sys, tempfile, time, functools, http.server, threading, io, base64, json, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); TESTS = os.environ.get('PNB_SUITES') or os.path.dirname(HERE)
for d in ('_lib', 'jbtn', 'daybox'): sys.path.append(os.path.join(TESTS, d))
import window, keys
from PIL import Image
from window import rd, sheets, themes
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # (5 by default: on a busy computer a script of the page was refused)
    def handle_error(self, *a):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(*a)
MOUSE = [window.MOUSE]
class Lab:
    def __init__(self, app, kind='edge'):
        self.kind = kind; self.d = tempfile.mkdtemp(prefix='pnbjb_'); ix = rd(os.path.join(app, 'index.php')); one, two, body = sheets(ix); th = themes(app); repo = ['penumbra_repository.css']; self.names = re.findall(r'"theme-([a-z-]+)"\s*:\s*\{', th); js = rd(os.path.join(app, 'js', 'penumbra_repository.js')); i = js.find('var COLUMNS = ['); self.cols = re.findall(r"key: '([A-Z_]+)'", js[i:js.find('var _colByKey', i)]); self.rich = 'rich=1&pref=' + urllib.parse.quote(json.dumps({'visible': dict.fromkeys(self.cols, True)}));   # (every column the list has)
        assert len(self.names) == 22, self.names
        for x in one + two + body + repo: shutil.copyfile(os.path.join(app, 'css', x), os.path.join(self.d, x))
        for x in ('jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'penumbra_a11y.js', 'penumbra_repository.js'): shutil.copyfile(os.path.join(app, 'js', x), os.path.join(self.d, x))
        shell = re.search(r'<div id="openReportListLightbox" class="help-lightbox">\s*<div class="lightbox-content"[^>]*></div>\s*</div>', ix)
        if not shell: raise SystemExit('RESULT: RED (index.php has another shell for the report list now)')
        mj = rd(os.path.join(app, 'js', 'main.js')); k = mj.find('window.pnbZoomOf = function (el) {'); zoom = mj[k:mj.find('};', k) + 2] if k > 0 else ''
        if not zoom: raise SystemExit('RESULT: RED (js/main.js has no pnbZoomOf any more, or gives it out in another way)')
        sym = ''.join(re.findall(r'<symbol id="pnbi-(?:repository|search)".*?</symbol>', ix, re.S)); L = lambda xs: ''.join('<link rel="stylesheet" href="%s">\n' % x for x in xs); S = lambda x: '<script src="%s"></script>\n' % x
        open(os.path.join(self.d, 'p.html'), 'w', encoding='utf-8', newline='').write('<!DOCTYPE html>\n<html lang="en" class="pnb-root"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>the report list</title>\n' + L(one) + th + L(two + repo)
            + '<script>window.Q = new URLSearchParams(location.search); window.ERR = []; window.addEventListener("error", function (e) { ERR.push(e.message + " @" + (e.filename || "").split("/").pop() + ":" + e.lineno); }); window.addEventListener("unhandledrejection", function (e) { ERR.push("rejection: " + e.reason); });</script>\n'
            + S('jquery-3.7.1.min.js') + S('jquery-ui.min.js') + S('moment.min.js') + '</head>\n<body data-theme="theme-default">\n' + L(body) + '<svg style="display:none">' + sym + '</svg>\n' + shell.group(0)
            + '\n<script>if (Q.get("page")) document.body.classList.add("pnb-repo-mode"); const penumbra_vars = { isAdmin: true, isGlobalAdmin: true, repoMode: !!Q.get("page"), currentUserKey: "tester", shibboleth: { ouc: "" } }; window.Penumbra = {}; $.fx.speeds._default = 60; window.show_text = function () { }; ' + zoom + '</script>\n'
            + '<script src="page.js"></script>\n' + S('penumbra_a11y.js') + S('penumbra_repository.js') + '</body></html>')
        shutil.copyfile(os.path.join(HERE, 'page.js'), os.path.join(self.d, 'page.js'))
        self.spare, self.all, self.lock = [], [], threading.Lock(); self.srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=self.d)); threading.Thread(target=self.srv.serve_forever, daemon=True).start()
    def plant(self, name, faults):   # the page once more, with other words in the list's style sheet or script: {'css' | 'js': [(old, new), ...]}
        page = rd(os.path.join(self.d, 'p.html'))
        for kind, pairs in faults.items():
            f = 'penumbra_repository.' + kind; t = rd(os.path.join(self.d, f))
            for old, new in pairs:
                if t.count(old) != 1: raise SystemExit('RESULT: RED (the planted fault %s does not fit %s: its words are there %d times: %s)' % (name, f, t.count(old), old.strip()[:90]))
                t = t.replace(old, new)
            open(os.path.join(self.d, '%s~%s' % (name, f)), 'w', encoding='utf-8', newline='').write(t); assert page.count('"%s"' % f) == 1; page = page.replace('"%s"' % f, '"%s~%s"' % (name, f))
        open(os.path.join(self.d, name + '~p.html'), 'w', encoding='utf-8', newline='').write(page); return name + '~p.html'
    def url(self, q='', page='p.html'): return 'http://127.0.0.1:%d/%s?%s' % (self.srv.server_port, page, q)
    def open(self, q='', w=1500, h=820, page='p.html'):
        os.environ.pop('__COMPAT_LAYER', None); u = self.url(q, page)
        with self.lock: b = self.spare.pop() if self.spare else None
        if b:   # a browser that has done its job shows the next page
            try:
                b.ev('(window.__old = 1, 1)')
                if self.kind == 'firefox': b.b.cmd('browsingContext.setViewport', {'context': b.b.ctx, 'viewport': {'width': w, 'height': h}}); b.b.nav(u)
                else: b.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': False}); b.call('Page.navigate', {'url': u})
            except Exception: b = None
        for n in range(4):   # (Firefox loses its first window now and then while it starts)
            if b: break
            try: b = keys.Firefox(u, w, h, (('ui.prefersReducedMotion', '1'),)) if self.kind == 'firefox' else keys.Edge(u, w, h, MOUSE, motion=False); self.all.append(b)
            except RuntimeError:
                if n == 3: raise
        t0 = time.time()
        while b.ev('!!(document.readyState === "complete" && !window.__old && window.PenumbraRepo && window.openList)') is not True:
            if time.time() - t0 > 60: raise RuntimeError('the page did not come up: %s' % b.ev('JSON.stringify(window.ERR)'))
            time.sleep(.05)
        n = b.ev('openList()')
        if not isinstance(n, (int, float)): raise RuntimeError('the list did not open: ' + str(n)[:300])
        return b
    def back(self, b):   # done with it: for the next page, unless something went wrong with it
        if sys.exc_info()[0]: return
        if getattr(b, 'media', False): b.call('Emulation.setEmulatedMedia', {'features': [{'name': 'forced-colors', 'value': 'none'}, {'name': 'prefers-color-scheme', 'value': 'light'}, {'name': 'prefers-reduced-motion', 'value': 'reduce'}]}); b.media = False
        with self.lock: self.spare.append(b)
    def end(self):
        for b in self.all:
            try: b.close()
            except Exception: pass
        self.srv.shutdown(); shutil.rmtree(self.d, ignore_errors=True)
    def __enter__(self): return self
    def __exit__(self, *e): self.end()
def photo(b, clip=None):
    if hasattr(b, 'call'): d = b.call('Page.captureScreenshot', dict({'format': 'png'}, **({'clip': dict(zip(('x', 'y', 'width', 'height'), clip), scale=1)} if clip else {})))['data']
    else: d = b.b.cmd('browsingContext.captureScreenshot', dict({'context': b.b.ctx}, **({'clip': dict(zip(('x', 'y', 'width', 'height'), clip), type='box')} if clip else {})))['data']
    return Image.open(io.BytesIO(base64.b64decode(d))).convert('RGB')
