# The page with the real table: the pick list suite's page (its fake server, jrowfeat's rows, the whole js/main.js), with every style sheet and theme of
# the app, and the Report Journal box of View Options beside it. On the table a button stands on rows, bands and gradients: there the ground is read from
# pictures (its faintest tenth), with the inks taken out; in the boxes it is reckoned as in the window.
import base64, io, json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.parse, urllib.request
import websocket
from PIL import Image
from window import HERE, TESTS, EDGE, MOUSE, pnbserve, sheets, themes, plant, rd

def builder():   # the pick list suite's page builder, without its run
    p = os.path.join(TESTS, 'picklist', 'run.py'); src = open(p, encoding='utf-8').read(); g = {'__name__': 'picklist_run', '__file__': p}
    old, sys.argv = sys.argv, ['run.py']
    try: exec(compile(src[:src.index('stage = pnbserve.watch(')], p, 'exec'), g)
    finally: sys.argv = old
    return g
O = lambda i, l, c='': {'id': i, 'label': l, 'color': c}
KEY = ['PROTOCOL NO.', 'PROTOCOL TYPE']
VO = {'journalKeyColumns': KEY, 'journalToggles': [{'key': 'toggle1', 'label': 'Done'}], 'journalRowNotes': True, 'journalToggleWho': True, 'journalFields': [
    {'key': 'status', 'type': 'pick', 'label': 'Status', 'options': [O('o1', 'Not started', 'grey'), O('o2', 'In progress', 'blue'), O('o3', 'Done', 'green')]}, {'key': 'due', 'type': 'date', 'label': 'Due'}, {'key': 'nextstep', 'type': 'text', 'label': 'Next step'},
    {'key': 'reviewer', 'type': 'lookup', 'label': 'Reviewer', 'source': "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", 'strict': False, 'fromPrompt': 'PI Name'}]}
PIV = {'v': 2, 'rows': ['PROTOCOL TYPE', 'STATUS'], 'cols': [], 'vals': 'AMOUNT', 'agg': ['sum'], 'aggLabels': ['Amount'], 'aggColOverrides': ['AMOUNT'], 'aggFilters': None, 'aggFormulas': None, 'rowLayout': 'nested', 'colLayout': 'nested', 'sortOrder': 'asc',
       'colSortOrder': 'asc', 'stickyColCount': 2, 'totalColAggs': None, 'totalRowAggs': None, 'totalRowAggLabels': None, 'totalRowAggBaseIdx': None, 'rankN': None, 'rankDir': None, 'rankAgg': None, 'rankOther': True, 'rankScope': None, 'noBreakdown': False, 'startExpanded': True, 'hideEmpty': False}
CELL = {'vo': VO}
# every second note icon of a pivot or a group gets notes, as the journal's answer would give them
NOTED = lambda root: 'var b = document.querySelectorAll(%s); if (!b.length) throw new Error("no note icons"); [].forEach.call(b, function (x, i) { if (i %% 2) return; x.classList.add("has-notes"); x.setAttribute("data-count", "2"); });' % json.dumps(root + ' .journal-pvnote-btn')
CLICK = lambda sel, box: 'one(%s).click(); await until(function () { return document.querySelector(%s); }, "no box");' % (json.dumps(sel), json.dumps(box))
MENU = lambda sel: 'for (var i = 0; i < 40 && !document.querySelector("#pnbHeadMenu .pnb-hm-item"); i++) { one(%s).click(); await wait(250); }' % json.dumps(sel)   # its script comes with the first click
JB = '.journal-pvnote-btn, .journal-notes-btn, .journal-field-cell, .journal-toggle-box'
BAND, ARROW = '.group-hide, .group-chevron', '.pivot-collapse-toggle'   # (2026-12-28, hidex) the signs of a group's band and of a pivot's labels
GROUPED = lambda depth=0: dict(CELL, set=dict({'groupBy': 'PROTOCOL TYPE,STATUS', 'visibleColumns': [1, 0, 2, 3, 4]}, **({'groupStartDepth': depth} if depth else {})))
PIVOT = lambda *rows, **more: dict(CELL, set={'pivot': dict(PIV, rows=list(rows), **more)})
SHUT = ' one("#pivotResultTable .pivot-collapse-toggle").click(); await until(function () { return document.querySelector("#pivotResultTable .pivot-group-collapsed"); }, "nothing collapsed");'
LIST = lambda i: ' document.body.classList.add("pnb-gl-on"); [].forEach.call(document.querySelectorAll("#groupedResultsContainer > .group-wrapper"), function (w, i) { w.classList.add(i === %d ? "pnb-gl-sel" : "pnb-gl-off"); });' % i   # the List layout's looks, with one group chosen: its band is another ground
OPENED = ' var o = [].filter.call(document.querySelectorAll("#journalRowConfig .journal-field-def-more"), function (b) { return b.getAttribute("aria-expanded") !== "true"; }); if (!o.length) throw new Error("nothing to open"); for (var i = 0; i < o.length; i++) { var b = o[i].id ? document.getElementById(o[i].id) || o[i] : o[i]; b.click(); await wait(120); }'
# name: (the report, what to do, where to look, which buttons, by picture: how wide, or 0; what measures it, mBtn if nothing)
STATES = {
    'pivot': (dict(CELL, set={'pivot': PIV}), NOTED('#pivotResultTable'), '#pivotResultTable', JB + ', ' + ARROW, 1000),
    'pivotshut': (PIVOT('PROTOCOL TYPE', 'STATUS', 'TITLE'), SHUT, '#pivotResultTable', ARROW, 1000),   # its first group collapsed
    'pivotones': (PIVOT('PROTOCOL NO.', 'STATUS', 'PROTOCOL TYPE'), '', '#pivotResultTable', ARROW, 1000),   # groups of one row: labels that span nothing, and light up with their row
    'pivotflat': (dict(CELL, set={'pivot': dict(PIV, rowLayout='flat')}), NOTED('#pivotResultTable'), '#pivotResultTable', JB, 1000),
    'grouped': (GROUPED(3), NOTED('#groupedResultsContainer'), '#groupedResultsContainer', JB + ', ' + BAND, 1000),
    'groupshut': (GROUPED(), '', '#groupedResultsContainer', BAND, 1000),
    'grouphalf': (GROUPED(1), '', '#groupedResultsContainer', BAND, 1000),   # the first level open, the second not
    'grouplist': (GROUPED(3), NOTED('#groupedResultsContainer > .group-wrapper > .group-header') + LIST(1), '#groupedResultsContainer', '.group-header .journal-pvnote-btn, .group-hide', 1000),
    'grouplist-noted': (GROUPED(3), NOTED('#groupedResultsContainer > .group-wrapper > .group-header') + LIST(0), '#groupedResultsContainer', '.group-header .journal-pvnote-btn, .group-hide', 1000),
    'cells': ({'vo': dict(VO, journalToggleWho=False), 'set': {'visibleColumns': [0, 1]}}, '', '#container-parent', JB, 1500),   # all its columns in sight
    'datebox': (CELL, MENU('td .journal-field-cell.is-date') + ' [].filter.call(document.querySelectorAll("#pnbHeadMenu .pnb-hm-item"), function (x) { return /pick|other|date/i.test(x.textContent); })[0].click(); await until(function () { return document.querySelector("#pnbDateBox"); }, "no date box");', '#pnbDateBox', '', 0),
    'textbox': (CELL, CLICK('td .journal-field-cell.is-text:not(.is-lookup)', '#pnbTextBox'), '#pnbTextBox', '', 0),
    'lookbox': (CELL, CLICK('td .journal-field-cell.is-text.is-lookup', '#pnbTextBox'), '#pnbTextBox', '', 0),
    'panel-all': (CELL, '', '#JBBOX', '', 0),
    'panel-dup': ({'vo': dict(VO, journalKeyColumns=['PROTOCOL NO.'])}, '', '#JBBOX', '', 0),
    'panel-missing': ({'vo': dict(VO, journalKeyColumns=['PROTOCOL NO.', 'PI_ID'])}, '', '#JBBOX', '', 0),
    'panel-new': ({'vo': dict(VO, journalKeyColumns=None, journalToggles=[], journalFields=[], journalRowNotes=False)}, '', '#JBBOX', '', 0),
    'panel-read': ({'vo': dict(VO, journalKeyColumns=['PROTOCOL NO.'])}, OPENED, '#journalRowConfig .is-locked .journal-field-def.is-open > .journal-field-def-body', '', 0, 'mRead'),
    'pivot-still': (dict(CELL, set={'pivot': PIV}), NOTED('#pivotResultTable td[rowspan]:not([rowspan="1"])'), '', '', 0, 'mStill')}
THEN = r'''(async function () { var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); }, until = async function (f, no) { for (var i = 0; i < 100; i++) { if (f()) return; await wait(100); } throw new Error(no); },
  one = function (s) { var e = [].filter.call(document.querySelectorAll(s), function (x) { return x.getClientRects().length; })[0]; if (!e) throw new Error("no " + s); return e; }; %s ; await wait(300); return "ok"; })()'''
# the box of View Options, where it stands in the console
PANEL = r'''<script>window.JBREADY = function () { if (window.__jb) return; window.__jb = true; var adm = document.getElementById('admWrapper'), tab = document.getElementById('view-options-tab'), p = document.getElementById('journalRowConfig'), b = document.createElement('div');
  adm.innerHTML = ''; adm.style.cssText = 'position:fixed;left:0;top:0;z-index:20000;display:block;margin:0;padding:0;border:0;width:851px;height:100%;overflow:auto;background:var(--bg-surface, #fff)';
  adm.appendChild(tab); tab.style.display = 'block'; tab.style.padding = '16px'; tab.style.boxSizing = 'border-box'; document.querySelector('#view-options-tab .view-options-eu').style.display = 'none';
  b.id = 'JBBOX'; p.parentNode.insertBefore(b, p); b.appendChild(p); document.getElementById('viewOptionJournal').checked = true; if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI(); };</script>'''
CFG = r'''(function () { var c = new URLSearchParams(location.search).get('cfg'); if (!c) return; c = JSON.parse(decodeURIComponent(escape(atob(c)))); for (var k in c.vo || {}) window.__STORED.viewOptions[k] = c.vo[k]; for (var j in c.set || {}) window.__STORED[j] = c.set[j]; })();'''
BARE = ('.is-BARE :is(button, a, label, span), .is-BARE :is(button, a, label, span) * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; } .is-BARE :is(button, a, label, span) svg, .is-BARE :is(button, a, label, span) svg * { stroke: transparent !important; fill: transparent !important; }'
        ' .is-BARE :is(button, a, label, span)::after, .is-BARE :is(button, a, label, span)::before { color: transparent !important; }'
        ' #groupedResultsContainer .group-header, #groupedResultsContainer th { position: static !important; }')   # pinned, they would lie over one another on a page with nothing above the table

LUT = [(v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4) for v in (i / 255 for i in range(256))]
def lum(c): return 0.2126 * LUT[int(round(c[0]))] + 0.7152 * LUT[int(round(c[1]))] + 0.0722 * LUT[int(round(c[2]))]
def look(im, o):   # the faintest tenth of what lies behind a part
    l, t, r, b = o['r']; box = im.crop((int(l), int(t), max(int(l) + 2, int(r)), max(int(t) + 2, int(b)))); cols = box.getcolors(100000) or []; n = sum(c for c, _ in cols); a = o['ink'][3]; vs = []
    for c, px in cols: f = [o['ink'][i] * a + px[i] * (1 - a) for i in range(3)]; x, y = lum(f), lum(px); vs.append(((max(x, y) + .05) / (min(x, y) + .05), c, f, px))
    vs.sort(key=lambda x: x[0]); got = 0; hx = lambda c: '#%02x%02x%02x' % tuple(int(round(x)) for x in c)
    for v, c, f, px in vs:
        got += c
        if got >= n * .1: return round(v, 2), hx(f), hx(px)

READY = '!!(window.__queryDone >= 1 && window.__JR_HIDES >= 1 && !window.__jPending && window.JBREADY)'
class Page:
    def __init__(self, t, url, w, h):
        self.t, self.n = t, 0; self.tab = t.jget('/json/new?about:blank', 'PUT'); self.ws = websocket.create_connection(self.tab['webSocketDebuggerUrl'], timeout=120, suppress_origin=True)
        for m in ('Page.enable', 'Runtime.enable'): self.call(m)
        self.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': False}); self.call('Page.navigate', {'url': url}); t0 = time.time()
        while not self.ev(READY):
            if time.time() - t0 > 90: raise RuntimeError('the page did not come up: ' + str(self.ev('JSON.stringify([window.__queryDone, window.__JR_HIDES, window.__errors, window.__JR_ERR])')))
            time.sleep(.2)
        time.sleep(.5); self.ev('JBREADY(); 1')
    def call(self, m, p=None):
        self.n += 1; self.ws.send(json.dumps({'id': self.n, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == self.n:
                if 'error' in r: raise RuntimeError(m + ': ' + json.dumps(r['error']))
                return r.get('result', {})
    def ev(self, js):
        r = self.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:400])
        return r['result'].get('value')
    def photo(self): return Image.open(io.BytesIO(base64.b64decode(self.call('Page.captureScreenshot', {'format': 'png'})['data']))).convert('RGB')
    def close(self):
        self.ws.close()
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.t.dp, self.tab['id']), timeout=10).read()
        except Exception: pass

class Table:
    PAGE = Page   # (firefox.py has its own)
    def __init__(self, app):
        self.d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbjb_')); g = builder(); js = lambda n: os.path.join(app, 'js', n); ix = rd(os.path.join(app, 'index.php')); one, two, body = sheets(ix); th = themes(app)
        for x in list(g['LIBS']) + ['penumbra_fields.js', 'penumbra_a11y.js', 'penumbra_rowsave.js', 'penumbra_cards.js']: shutil.copyfile(js(x), os.path.join(self.d, x))
        for x in one + two + body: shutil.copyfile(os.path.join(app, 'css', x), os.path.join(self.d, x))
        open(os.path.join(self.d, 'main_jr.js'), 'wb').write(g['hook'](g['read_b'](js('main.js'))).replace('"penumbraKeptJournalFields"', '"penumbraKeptJournalFields","applyTheme"', 1).encode('utf-8', 'surrogateescape'))
        raw = g['read_b'](os.path.join(app, 'index.php')); h = g['build_harness'](g['lift_panel'](raw), raw); L = lambda xs: ''.join('<link rel="stylesheet" href="%s">\n' % x for x in xs); own = open(os.path.join(HERE, 'measure.js'), encoding='utf-8').read()
        for a, b in (('<link rel="stylesheet" href="main.css">\n<link rel="stylesheet" href="penumbra_fields.css">', L(one) + th.split('<script>')[0] + L(two + body)), ('<html><head>', '<html lang="en" class="pnb-root"><head>'),
                     ('<script src="jquery-3.7.1.min.js"></script>', '<script>' + th.split('<script>', 1)[1] + '\n<script>' + CFG + '</script>\n<script src="jquery-3.7.1.min.js"></script>'), ('<script src="driver.js"></script>', '<script src="penumbra_a11y.js"></script>' + PANEL + '<script>\n' + own + '\n</script>')):
            if h.count(a) != 1: raise SystemExit('RESULT: RED (the pick list suite\'s page has no longer: %s)' % a[:90])
            h = h.replace(a, b)
        open(os.path.join(self.d, 'harness.html'), 'w', encoding='utf-8').write(h)
        def port(): s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
        self.hp, self.dp = port(), port(); self.srv = pnbserve.start(self.hp, self.d); self.browser()
    def browser(self):
        env = dict(os.environ); env.pop('__COMPAT_LAYER', None)
        self.edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions', '--user-data-dir=' + os.path.join(self.d, 'profile'), '--window-size=1200,900', '--force-prefers-reduced-motion', MOUSE,
                                      '--remote-debugging-port=%d' % self.dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
        for _ in range(300):
            try: self.jget('/json/version'); break
            except Exception: time.sleep(.2)
    def jget(self, p, m='GET'): return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (self.dp, p), method=m), timeout=30).read().decode())
    def plant(self, name, *fault): return plant(self.d, 'harness.html', name, *fault)
    def measure(self, name, want=None, page='harness.html'):
        cfg, act, root, only, photo = STATES[name][:5]; fn = (STATES[name] + ('mBtn',))[5]; c = urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe='')
        p = self.PAGE(self, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (self.hp, page, c), photo or 1000, 700 if photo else 1300)
        try:
            if not name.startswith('panel'): p.ev('document.getElementById("admWrapper").style.display = "none"; 1')
            p.ev(THEN % act)
            if not photo: p.ev('window.Q = new URLSearchParams(%s); 1' % json.dumps('themes=' + ','.join(want) if want else '')); r = p.ev('%s(%s)' % (fn, json.dumps(root))); r['err'] = p.ev('ERR'); return r
            # the table alone, from the top of the page
            p.ev('(function () { var e = document.querySelector(%s); while (e && e !== document.body) { [].forEach.call(e.parentElement.children, function (x) { if (x !== e && !/SCRIPT|STYLE|LINK/.test(x.tagName)) x.style.display = "none"; }); e.style.maxHeight = "none"; e = e.parentElement; } window.scrollTo(0, 0); })(); 1' % json.dumps(root))
            # the app gives the table's box its height a moment later: asked before that, the lower rows are not in sight, and fewer kinds are measured
            p.ev('(async function () { var last = -1, same = 0; for (var i = 0; i < 80 && same < 5; i++) { var n = mParts(%s, %s).length; same = n === last ? same + 1 : 0; last = n; await new Promise(function (r) { setTimeout(r, 100); }); } return last; })()' % (json.dumps(root), json.dumps(only)))
            p.ev('pseudoReady(); (function () { var s = document.createElement("style"); s.textContent = %s; document.head.appendChild(s); })(); 1' % json.dumps(BARE)); kinds = p.ev('mParts(%s, %s)' % (json.dumps(root), json.dumps(only))); low = []; n = 0
            for t in want or p.ev('THEMES'):
                p.ev('setTheme(%s); 1' % json.dumps(t)); time.sleep(.35)   # the page goes from one theme to the next in steps
                for s in ('rest', 'beside', 'row', 'hover', 'focus', 'both', 'press'):
                    ps = p.ev('mState("%s")' % s)
                    if not ps: continue
                    im = p.photo()
                    for o in ps:
                        n += 1
                        if 'ring' in o: low.append([t, s, o['b'], 'ring', 'at %d %%' % round(o['ring'] * 100), o['ring'], '', '', 1]); continue
                        v = look(im, o)
                        if v and v[0] < o['bar']: low.append([t, s, o['b'], o['p'], o['t'], v[0], v[1], v[2], o['bar']])
            return {'kinds': kinds, 'n': n, 'low': low, 'err': p.ev('ERR')}
        finally: p.close()
    def end(self): pnbserve.end(self.d, self.srv)
