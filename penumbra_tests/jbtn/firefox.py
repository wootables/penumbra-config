# The same screens and the same measures in the installed Firefox:   py -3 run.py --firefox [--app D] [--only a,b] [--themes a,b] [--lanes n]
# Firefox lets no script change a rule's selector. The classes that stand for the pointer and the keyboard (measure.js) are written into the pages' copies
# of the style sheets instead, before the page is opened. The pages are driven over WebDriver BiDi, by the suite daybox's keys.py.
import base64, functools, http.server, io, os, re, sys, threading, time
import table, window
from PIL import Image
sys.path.append(os.path.join(window.TESTS, 'daybox'))
import keys
MAP = [(r':hover(?![\w-])', ':is(:hover,.is-H)'), (r':focus-visible', ':is(:focus-visible,.is-F)'), (r':focus-within', ':is(:focus-within,.is-W)'), (r':focus(?![\w-])', ':is(:focus,.is-F)'), (r':active(?![\w-])', ':is(:active,.is-A)')]
STILL = "window.pseudoReady = function () { var st = document.createElement('style'); st.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'; document.head.appendChild(st); };"
def turned(d, page, more=()):
    def turn(t):
        t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
        for a, b in MAP: t = re.sub(a, b, t)
        return t
    for f in [x for x in os.listdir(d) if x.endswith('.css')] + [page]:
        p = os.path.join(d, f); s = open(p, encoding='utf-8', errors='replace', newline='').read(); n = len(re.findall(r':(?:hover|focus|active)', s))
        s = turn(s) if f != page else re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m[1] + turn(m[2]) + m[3], s, flags=re.S)
        for a, b in more if f == page else ():
            if s.count(a) != 1: raise SystemExit('RESULT: RED (the page has no longer: %s)' % a)
            s = s.replace(a, b)
        if f == 'main.css' and n < 400: raise SystemExit('RESULT: RED (only %d rules for the pointer and the keyboard)' % n)
        open(p, 'w', encoding='utf-8', newline='').write(s)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, *a):   # the browser went on before a picture came: no fault, and no lines in the report
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(*a)
class Window(window.Window):
    def __init__(self, app):
        super().__init__(app); turned(self.d, 'p.html', [('<script>window.RUN();</script>', '<script>' + STILL + ' window.RUN();</script>')])
        self.srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=self.d)); threading.Thread(target=self.srv.serve_forever, daemon=True).start()
    def ask(self, frames):
        got, b = {}, keys.open_browser('firefox', 'about:blank', 1000, 760)
        try:
            for q in frames:
                b.b.nav('http://127.0.0.1:%d/%s' % (self.srv.server_port, q)); t0 = time.time()
                while q not in got and time.time() - t0 < 150:
                    r = b.ev('window.__OUT || null')
                    if isinstance(r, dict): got[q] = r
                    else: time.sleep(.2)
        finally: b.close()
        return got
    def end(self): self.srv.shutdown(); super().end()
class Page:   # table.py's page
    def __init__(self, t, url, w, h):
        self.b = keys.open_browser('firefox', url, w, h); t0 = time.time()
        while self.ev(table.READY) is not True:
            if time.time() - t0 > 90: self.close(); raise RuntimeError('the page did not come up')
            time.sleep(.2)
        time.sleep(.5); self.ev('JBREADY(); ' + STILL + ' 1')
    def ev(self, js):
        r = self.b.ev('(0, eval)(%s)' % window.json.dumps(js))   # table.py writes whole statements
        if isinstance(r, str) and r.startswith('EXCEPTION'): raise RuntimeError(r[:400])
        return r
    def photo(self): return Image.open(io.BytesIO(base64.b64decode(self.b.b.cmd('browsingContext.captureScreenshot', {'context': self.b.b.ctx})['data']))).convert('RGB')
    def close(self): self.b.close()
class Table(table.Table):
    PAGE = Page
    def browser(self): turned(self.d, 'harness.html')
