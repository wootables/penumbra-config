# The page of the uifast suite: index.php's REAL body round the table (its PHP and inline scripts taken out), the real main.js with the modules
# an ordinary page loads, every style and theme, real mouse and keys over CDP, traces and CPU profiles. The server's answers, the rows and Edge
# come from the bigtab suite's rig, which stands on the links harness. Why the real body: on a short stand-in page the same key press costs
# something else altogether (a letter typed in a box: 11 ms here, 40 there), and two changes that helped there did harm here.
#   with Rig(app) as rig: p = rig.page(n=3000, cols=17, theme='theme-default', rows_sel='200', state={...}); p.js('UF.geo()'); p.close()
import collections, importlib.util, json, os, re, shutil, sys, time
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
CHROME = next((p for p in (r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe') if os.path.exists(p)), None)

def sister(name):
    """a suite beside this one, or the one on the share"""
    return next(d for d in (os.path.join(os.path.dirname(HERE), name), os.path.join(TESTS, name)) if os.path.isdir(d))
os.environ.setdefault('PNB_TESTS', os.path.dirname(sister('links')))
_s = importlib.util.spec_from_file_location('bt_rig', os.path.join(sister('bigtab'), 'rig.py'))
bt = importlib.util.module_from_spec(_s); _s.loader.exec_module(bt)

# index.php's order; what the links harness does not load by itself
BEFORE_MAIN = ['penumbra_idcard', 'penumbra_verified', 'penumbra_dict', 'penumbra_a11y', 'penumbra_palette_boot']
AFTER = ['penumbra_nestcols', 'penumbra_fields', 'penumbra_wsmenu', 'penumbra_aiprofile', 'penumbra_railfade', 'penumbra_userseg']
CSS_FIRST = ['jquery-ui', 'codemirror.min', 'show-hint', 'foldgutter']
CSS_LAST = ['penumbra_people', 'penumbra_idcard', 'penumbra_verified', 'penumbra_tiles', 'search_builder', 'penumbra_presets', 'penumbra_dict', 'penumbra_fields', 'penumbra_wsmenu', 'penumbra_aiprofile',
            'penumbra_railfade', 'penumbra_cellsel', 'penumbra_grouplist']
PALETTE = ' data-js="penumbra_palette.js" data-css="penumbra_palette.css"'

def markup(index):
    s = index.replace('\r\n', '\n')
    s = s[[m.end() for m in re.finditer(r'<body\b(?:<\?.*?\?>|[^>])*>', s, re.S)][-1]:s.rindex('</body>')]        # the last one: the first belongs to a page that says no
    for pat in (r'<\?(?:php|=).*?\?>', r'<script\b.*?</script>', r'<noscript\b.*?</noscript>'): s = re.sub(pat, '', s, flags=re.S)
    if 'id="tableSearch"' not in s or 'id="settingsPanel"' not in s: raise SystemExit('index.php has changed: its body was not read')
    return s

# what the page's own PHP leaves out or switches off
FIX = '''<script>(function () { var D = document, gone = function (i) { var e = D.getElementById(i); if (e) e.remove(); };
  ['pnlSplash', 'importDragOverlay'].forEach(gone); var lo = D.getElementById('loadingOverlay'); if (lo) lo.style.display = 'none';
  var adm = D.getElementById('admWrapper');
  if (window.__PV.role === 'editor') { if (adm && adm.nextElementSibling && adm.nextElementSibling.querySelector('#sqlQuery')) adm.nextElementSibling.remove(); if (adm) adm.style.display = 'none'; } else if (adm) adm.remove();
  var seen = {}; D.querySelectorAll('[id]').forEach(function (e) { if (seen[e.id]) e.remove(); else seen[e.id] = 1; });
  var l = D.querySelector('.landing-container'); if (l) l.remove(); var rt = D.getElementById('resultsTable'); if (rt) rt.removeAttribute('style'); })();</script>'''
QUIET = '''(() => { const q = document.createElement("style"); q.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; } #dataLoadedTimestamp, .ui-tooltip { visibility: hidden !important; }"; document.head.appendChild(q); return 1; })()'''


class Rig(bt.Rig):
    """over: {'main.js': text or bytes} put over the app's own files (a mutant)"""
    def __init__(self, app=APP, over=None, keep=False): super().__init__(app, keep); self.over = over or {}

    def __enter__(self):
        super().__enter__()
        h = open(os.path.join(self.stage, 'harness.html'), 'rb').read().decode('utf-8', 'surrogateescape'); main = '<link rel="stylesheet" href="main.css">'
        for c in CSS_FIRST + CSS_LAST:
            link = '<link rel="stylesheet" href="%s.css">' % c
            if link not in h: h = h.replace(main, '%s\n%s' % ((link, main) if c in CSS_FIRST else (main, link)), 1)
            self._copy('css', c + '.css')
        asked = re.sub(r'document\.write\(.*', '', h); tag = lambda f: '<script src="%s.js"%s></script>\n' % (f, PALETTE if f == 'penumbra_palette_boot' else '')
        for a, add in (('<script src="main.js"></script>', BEFORE_MAIN), ('<script src="page.js"></script>', AFTER)):
            if h.count(a) != 1: raise SystemExit('the links harness has %s x%d' % (a, h.count(a)))
            h = h.replace(a, ''.join(tag(f) for f in add if '"%s.js"' % f not in asked) + a)
        # the real body in place of the harness's own
        b = re.search(r'<body[^>]*>', h).end(); cfg = re.compile(r'<script src="cfg\.js"></script>\s*<script>.*?</script>', re.S).search(h, b); j = h.rindex('<script>', 0, h.index('localStorage.clear()'))
        h = h.replace(re.search(r'<html\b[^>]*>', h).group(0), re.findall(r'<html\b[^>]*>', self.read('index.php'))[-1], 1); b = re.search(r'<body[^>]*>', h).end(); cfg = re.compile(cfg.re).search(h, b); j = h.rindex('<script>', 0, h.index('localStorage.clear()'))      # its <html>
        h = h[:b] + '\n' + cfg.group(0) + '\n' + markup(self.read('index.php')) + FIX + '\n<pre id="out" hidden>running</pre>\n' + h[j:]
        h = h.replace('<script src="page.js"></script>', '<script src="page.js"></script>\n<script src="uf_page.js"></script>')
        self.put('harness.html', h); shutil.copyfile(os.path.join(HERE, 'page.js'), os.path.join(self.stage, 'uf_page.js'))
        for f in BEFORE_MAIN + AFTER + ['penumbra_palette', 'penumbra_dict_ui']: self._copy('js', f + '.js')
        for f in ('penumbra_palette', 'penumbra_dict_ui'): self._copy('css', f + '.css')
        self.put('search_builder_content.part.html', re.sub(r'<\?(?:php|=).*?(?:\?>|\Z)', '', self.read('search_builder_content.php'), flags=re.S))
        for n, t in self.over.items(): self.put(n, t)
        return self

    def _copy(self, sub, f):
        s = os.path.join(self.app, sub, f)
        if os.path.exists(s): shutil.copyfile(s, os.path.join(self.stage, f))

    def page(self, n=3000, cols=17, theme='theme-default', rows_sel='200', state=None, console=False, settle=1.5, **kw):
        """console: an editor with the console open. Closed (reading) is what nearly every page has."""
        p = Page(self.open(n=n, cols=cols, theme=theme, rows_sel=rows_sel, state=dict({'rowExpandDefault': True}, **(state or {})), **kw))
        if p.js('(() => { const a = document.getElementById("admWrapper"); return !!(a && a.getClientRects().length); })()') != console: p.js('(document.getElementById("toggleAdminViewBtn").click(), 1)'); time.sleep(1.2)
        time.sleep(settle); return p


class Page:
    def __init__(self, p): self.p = p
    def __getattr__(self, k): return getattr(self.p, k)
    def move(self, x, y): self.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'none'})
    def mouse(self, typ, x, y, button='left', held=0): self.call('Input.dispatchMouseEvent', {'type': typ, 'x': x, 'y': y, 'button': button, 'clickCount': 1, 'buttons': held})
    def click(self, x, y, button='left'): self.move(x, y); self.mouse('mousePressed', x, y, button, {'left': 1, 'right': 2}[button]); self.mouse('mouseReleased', x, y, button)
    def wheel(self, x, y, dy): self.call('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
    def key(self, key, code=None, vk=0, text=None, mods=0):
        """never Ctrl+C or Ctrl+X here: headless Edge shares the machine's clipboard"""
        a = {'key': key, 'code': code or key, 'windowsVirtualKeyCode': vk, 'nativeVirtualKeyCode': vk, 'modifiers': mods}
        self.call('Input.dispatchKeyEvent', dict(a, type='keyDown' if text else 'rawKeyDown', **({'text': text} if text else {}))); self.call('Input.dispatchKeyEvent', dict(a, type='keyUp'))
    def type(self, s, gap=0.08):
        for ch in s: self.key(ch, 'Key' + ch.upper() if ch.isalpha() else 'Space' if ch == ' ' else ch, ord(ch.upper()), text=ch); time.sleep(gap)
    def esc(self, n=1, gap=0.3):
        for _ in range(n): self.key('Escape', 'Escape', 27); time.sleep(gap)
    def enter(self): self.key('Enter', 'Enter', 13, text='\r')
    def ctrl(self, ch): self.key(ch, 'Key' + ch.upper(), ord(ch.upper()), mods=2)
    def paint(self): self.js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))))')
    def errors(self): return self.js('LK.errors()')

    def trace(self, act, settle=0.8, more=()):
        """what the threads did while act() ran: [(thread, {name: self ms}, total ms)] on the clock of the thread itself, so waiting does not count"""
        cats = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'cc', 'toplevel', 'v8'] + list(more)
        self.call('Tracing.start', {'transferMode': 'ReportEvents', 'traceConfig': {'includedCategories': cats, 'recordMode': 'recordAsMuchAsPossible'}}); act(); time.sleep(settle)
        self.p.n += 1; self.ws.send(json.dumps({'id': self.p.n, 'method': 'Tracing.end', 'params': {}})); ev = []
        while True:
            r = json.loads(self.ws.recv())
            if r.get('method') == 'Tracing.dataCollected': ev += r['params']['value']
            elif r.get('method') == 'Tracing.tracingComplete': return ev

    def profile(self, act, settle=0.8, us=100):
        """the raw CPU profile of act()"""
        self.call('Profiler.enable'); self.call('Profiler.setSamplingInterval', {'interval': us}); self.call('Profiler.start'); act(); time.sleep(settle); return self.call('Profiler.stop')['profile']


def selftimes(ev):
    """(main thread ms, {event name: self ms}) of a trace"""
    X = [e for e in ev if e.get('ph') == 'X' and 'dur' in e]
    main = collections.Counter((e['pid'], e['tid']) for e in X if e['name'] in ('UpdateLayoutTree', 'Layout', 'PrePaint', 'EventDispatch')).most_common(1)
    if not main: return 0.0, collections.Counter()
    X = sorted([e for e in X if (e['pid'], e['tid']) == main[0][0]], key=lambda e: (e['ts'], -e['dur'])); out, total, stack = collections.Counter(), 0.0, []
    for e in X:
        cpu = min(e.get('tdur', e['dur']), e['dur']) / 1000.0
        while stack and e['ts'] >= stack[-1][0]: stack.pop()
        if stack: out[stack[-1][1]] -= cpu
        else: total += cpu
        out[e['name']] += cpu; stack.append((e['ts'] + e['dur'], e['name']))
    return total, out
