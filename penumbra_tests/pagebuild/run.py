# =============================================================================
# pagebuild - a page of rows is all a load writes, and the Save dialog's note on rows per page, 2026-12-15
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn S,S] [--show]
# (A) A load wrote 200 rows in full before it answered, also at 10 or 50 rows per page. Now a page of them, 50 at least; None
#     (the email embed carries the rows the build left displayed) and All keep theirs.
# (B) The Save dialog's note came for Rows per page = All over 25,000 cells alone. Now it counts the cells on screen - the tables
#     inside cells too, every row where the pager is hidden - and comes from 5,000, naming a page size that stays light.
# The harness, the page half and the runner are pagerview's (its README notes apply). Headless Edge over CDP, the REAL main.js.
# Stages into %TEMP%\pnb_pgb_*; writes nothing to the webroot. --stage DIR: the files under test, the rest from live.
# --control = js/main.js BEFORE the change (d7b4a7c; give it with --stage): every NEW check red there, every other one green.
# =============================================================================
import base64, json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request, zlib
import websocket
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mk_harness

APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage')
one_mutant = opt('--mutant')
all_mutants = flag('--mutants')
control = True if flag('--control') else 0
show = flag('--show')
scn_only = opt('--scn')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
def read_t(rel): return open(pick(rel), 'rb').read().decode('utf-8', 'surrogateescape')
MAIN, PAL, GCAP = os.path.join('js', 'main.js'), os.path.join('js', 'penumbra_palette.js'), os.path.join('js', 'penumbra_groupcap.js')
CSS = os.path.join('css', 'main.css')

def tok(obj): return base64.urlsafe_b64encode(zlib.compress(json.dumps(obj).encode('utf-8'), 9)).decode().rstrip('=')

# ---- the pages -------------------------------------------------------------------------------------------------------
BIG = 4200
OFF = {'viewOptions': {'hidePagination': True}}
GROUP = {'groupBy': 'H_GROUP', 'groupStartDepth': 3}
PIVOT = {'pivot': {'v': 2, 'rows': ['H_GROUP', 'H_GROUP2'], 'cols': ['V_STATUS'], 'vals': 'H_AMT', 'agg': ['sum'], 'aggLabels': ['Amt'], 'aggColOverrides': ['H_AMT'],
    'aggFilters': None, 'aggFormulas': None, 'rowLayout': 'nested', 'colLayout': 'nested', 'sortOrder': 'asc', 'colSortOrder': 'asc', 'stickyColCount': 2,
    'totalColAggs': None, 'totalRowAggs': None, 'totalRowAggLabels': None, 'totalRowAggBaseIdx': None, 'rankN': None, 'rankDir': None, 'rankAgg': None,
    'rankOther': True, 'rankScope': None, 'noBreakdown': False, 'startExpanded': True, 'hideEmpty': False}}
def rows(v): return {'rowsPerPage': v}
NARROW = {}                                                              # '#' and 6 columns: 7 cells a row
WIDE = {'visibleColumns': ['#'] + [c for c in range(20) if c != 11]}     # 20 cells a row
NEST = {'visibleColumns': ['#', 0, 1, 2, 3, 4, 5, 11]}                   # 8, and H_JSON's table of 1 to 3 rows x 3
def st(*parts):
    out = {}
    for p in parts: out.update(p)
    return out

CASES, ORDER = {}, []
# A step = (check, new, what to do, what must then be true). new True: red before the change (--control).
def case(name, role, steps, n=300, state=None, ls=None, qs='', body=''):
    CASES[name] = {'cfg': {'role': role, 'n': n, 'state': state or {}, 'ls': ls or {}, 'body': body}, 'qs': qs, 'steps': steps}
    ORDER.append(name)
BUILT = ('value', 'PVT.built()')
def b(written, shown, n=300): return {'rows': n, 'written': written, 'shown': shown, 'gaps': 0}

# ---- A. the build ----------------------------------------------------------------------------------------------------------
for who in ('reader', 'editor'):
    case('b10-' + who, who, [('fifty', True, BUILT, b(50, 10))], state=rows('10'))
    case('b50-' + who, who, [('page', True, BUILT, b(50, 50))], state=rows('50'))
    case('b100-' + who, who, [('page', True, BUILT, b(100, 100))], state=rows('100'))
case('b200', 'reader', [('page', False, BUILT, b(200, 200))], state=rows('200'))
case('b500', 'reader', [('page', False, BUILT, b(500, 500, 700))], n=700, state=rows('500'))
case('ball', 'reader', [('every', False, BUILT, b(300, 300))], state=rows('all'))
case('bnone', 'reader', [('embed', False, BUILT, b(200, 200))], state=rows('none'))     # the rows an email embed carries
case('bsmall', 'reader', [('every', False, BUILT, b(40, 10, 40))], n=40, state=rows('10'))
# what comes on screen later is written as it comes
case('bpages', 'reader', [('two', True, ('value', '(async () => { await PVT.page(2); return PVT.built(); })()'), b(100, 50)),
                          ('last', True, ('value', '(async () => { document.querySelector("#lastPageBtn").click(); await PVT.settled(); return PVT.built(); })()'), b(150, 50)),
                          ('toAll', False, ('value', '(async () => { PVT.rows("all"); await PVT.settled(); return PVT.built(); })()'), b(300, 300))], state=rows('50'))
case('btonone', 'reader', [('none', False, ('value', '(async () => { PVT.rows("none"); await PVT.settled(); return PVT.built().gaps; })()'), 0)], state=rows('50'))
case('bsort', 'reader', [('sorted', False, ('value', '(async () => { document.querySelector("#tableHeader th[data-column=\\"1\\"]").click(); await PVT.settled(); var s = PVT.built(); return [s.shown, s.gaps]; })()'), [50, 0])], state=rows('50'))
case('bsearch', 'reader', [('found', False, ('value', '(() => { var s = PVT.built(); return s.gaps === 0 && s.shown > 0 && s.shown <= 50; })()'), True)], state=rows('50'), qs='&search=V_STATUS%20%3D%20Open')
case('bhid', 'reader', [('every', False, BUILT, b(300, 300))], state=st(rows('50'), OFF))      # no pager: every row
case('bkept', 'reader', [('own', True, BUILT, b(50, 25))], state=rows('200'), ls={'penumbra_report_preferences': {'lrfix': '25'}})
case('bkeptnone', 'reader', [('embed', False, BUILT, b(200, 200))], state=rows('50'), ls={'penumbra_report_preferences': {'lrfix': 'none'}})
case('bpivot', 'reader', [('left', False, ('value', '(async () => { PVT.click("#exitPivotModeBtn"); await PVT.sleep(400); await PVT.settled(); var s = PVT.built(); return [s.shown, s.gaps]; })()'), [50, 0])], state=st(rows('50'), PIVOT))
case('bgroup', 'reader', [('under', False, ('value', "Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (r) { return r.style.display !== 'none'; }).length"), 200), ('left', False, ('value', '(async () => { PVT.click("#removeGroupingLink"); await PVT.sleep(400); await PVT.settled(); var s = PVT.built(); return [s.shown, s.gaps]; })()'), [50, 0])], state=st(rows('50'), GROUP))
case('boff', 'reader', [('every', False, BUILT, b(300, 50))], state=rows('50'), qs='&lazycells=off')
case('bsnap', 'reader', [('page', True, BUILT, b(50, 25, 280))], state=rows('25'), qs='&snap=7')

# ---- B. the Save dialog's note ---------------------------------------------------------------------------------------------
WARN = ('value', 'PVT.warn()')
def quiet(name, n, *state): case('q-' + name, 'editor', [('quiet', False, WARN, None)], n=n, state=st(*state))
def use(to, text): return {'text': text, 'button': 'Use %d per page' % to, 'fix': 'rows', 'to': str(to)}
CLICK = ('value', '(async () => { var w = await PVT.warn(); await PVT.fix(); return [!!w, await PVT.warn()]; })()')
SAVE = ('value', 'PVT.save()')
# quiet: light as it is
quiet('200', 4200, rows('200'))
quiet('200wide', 4200, rows('200'), WIDE)         # 4,000
quiet('100nest', 4200, rows('100'), NEST)
quiet('all', 600, rows('all'))                    # 4,200
quiet('50', 4200, rows('50'), {'visibleColumns': ['#'] + list(range(20))})         # nothing lighter to offer
quiet('none', 4200, rows('none'), WIDE)
quiet('few', 45, rows('all'), WIDE)
quiet('pivot', 4200, rows('all'), WIDE, PIVOT)
quiet('group', 4200, rows('all'), WIDE, GROUP)
quiet('hidsmall', 300, rows('25'), OFF)
# a wide report at 500 a page
case('w-500', 'editor', [('note', True, WARN, use(100, 'Rows per page: 500. That puts 500 rows on screen at once: about 10,000 cells. Scrolling is jerky with that many.')),
                         ('fixed', True, CLICK, [True, None]), ('saved', True, SAVE, '100')], n=700, state=st(rows('500'), WIDE))
# All under the open's own guard (25,000), where nothing was said before
case('w-all', 'editor', [('note', True, WARN, use(200, 'Rows per page: All. That puts 800 rows on screen at once: about 5,600 cells. Scrolling is jerky with that many.')),
                         ('fixed', True, CLICK, [True, None]), ('saved', True, SAVE, '200')], n=800, state=rows('all'))
# ...and over it: readers get the guard's 200
GUARD = 'Rows per page: All. Every open would build all 4,200 rows before the page answers, so readers get 200 per page and a Load all anyway button.'
case('w-cap', 'editor', [('note', False, ('value', '(async () => { var w = await PVT.warn(); return w && [w.text, w.button]; })()'), [GUARD, 'Use 200 per page']),
                         ('fixed', False, CLICK, [True, None]), ('saved', False, SAVE, '200')], n=BIG, state=rows('all'))
case('w-capwide', 'editor', [('note', True, WARN, use(100, GUARD + ' Even 200 is about 4,000 cells, enough to make scrolling jerky.')),
                             ('saved', True, ('value', '(async () => { await PVT.fix(); return PVT.save(); })()'), '100')], n=BIG, state=st(rows('all'), WIDE))
# tables inside cells count with their own cells (8 a row without them: 2,800)
case('w-nest', 'editor', [('says', True, ('value', r'(async () => { var w = await PVT.warn(); return w ? [/counting the tables inside them/.test(w.text), /^Rows per page: All\. That puts 350 rows/.test(w.text), +w.to <= 100] : null; })()'), [True, True, True]),
                          ('fixed', True, CLICK, [True, None])], n=350, state=st(rows('all'), NEST))
# no pager: a reader gets every row whatever the page (25 here)
case('w-hid', 'editor', [('note', True, WARN, {'text': 'The pager is hidden (View Options), so readers get all 800 rows at once: about 5,600 cells. The report opens slowly and scrolling is jerky.', 'button': 'Show the pager', 'fix': 'pager', 'to': None}),
                         ('fixed', True, CLICK, [True, None]), ('saved', True, SAVE, '200')], n=800, state=st(rows('25'), OFF))      # (the box's own way back: the last page, or 200)
# ...with All: the pager alone (its box puts the page back to 200, light here); a wide one is offered a smaller page next
case('w-hidall', 'editor', [('pager', False, ('value', '(async () => { var w = await PVT.warn(); return w && w.fix; })()'), 'pager'),
                            ('done', False, CLICK, [True, None])], n=BIG, state=st(rows('all'), OFF))
case('w-hidnest', 'editor', [('pager', True, ('value', '(async () => { var w = await PVT.warn(); return w && w.fix; })()'), 'pager'),
                             ('thenPage', True, ('value', '(async () => { await PVT.fix(); var w = await PVT.warn(); return w && w.fix; })()'), 'rows'),
                             ('done', True, CLICK, [True, None])], n=900, state=st(rows('all'), OFF, {'visibleColumns': ['#'] + list(range(20))}))
# a pick made with the dialog open
case('w-pick', 'editor', [('comes', True, ('value', '(async () => { var a = await PVT.warn(); PVT.rows("500"); await PVT.settled(); var c = await PVT.warn(); return [!!a, !!c]; })()'), [False, True]),
                          ('goes', False, ('value', '(async () => { PVT.rows("100"); await PVT.settled(); return PVT.warn(); })()'), None)], n=700, state=st(rows('200'), WIDE))
# the row unticked in What this save changes: the report's own All would be saved; the button takes the change
case('w-untick', 'editor', [('kept', True, ('value', '(async () => { PVT.rows("25"); await PVT.settled(); await PVT.warn(); await PVT.untick("rowsPerPage"); var w = await PVT.warn(); return w && w.button; })()'), 'Use 200 per page'),
                            ('fixed', True, CLICK, [True, None]), ('saved', True, SAVE, '200')], n=800, state=rows('all'))
# a snapshot on screen: its rows are its own, the save writes the report's
SNAPKEEPS = {'zzSnapKeeps': True}      # a snapshot that can keep a layout of its own (page.js: the table has the column)
case('w-snap', 'editor', [('kind', False, ('value', 'window.__zzKeeps'), True), ('fixed', True, CLICK, [True, None]), ('own', False, ('value', 'document.querySelector("#rowsPerPageSelector").value'), 'all'), ('saved', True, SAVE, '100')], n=800, state=st(rows('all'), WIDE, SNAPKEEPS), qs='&snap=7')

# ---- mutants: one part undone; the checks named must turn red ---------------------------------------------------------------
MUTANTS = {
    'least200': ([(MAIN, 'var _PNB_EAGER_ROWS = 50,', 'var _PNB_EAGER_ROWS = 200,')], ['b10-reader.fifty', 'b50-reader.page', 'b100-editor.page', 'bsnap.page', 'bkept.own']),
    'nopage50': ([(MAIN, '_PNB_EAGER_ROWS_NOPAGE = 200;', '_PNB_EAGER_ROWS_NOPAGE = 50;')], ['bnone.embed', 'bkeptnone.embed']),
    'grouplike': ([(MAIN, 'if (pendingGroupByColumn) _eagerLeft = ', 'if (false) _eagerLeft = ')], ['bgroup.under']),
    'prehide': ([(MAIN, 'if (rowIndex >= _preHideFrom) {', 'if (rowIndex >= 50) {')], ['bnone.embed']),
    'snap200': ([(MAIN, 'let _rbEager = _pnbEagerRows(_rbRpp),', 'let _rbEager = 200,')], ['bsnap.page']),
    'noinner': ([(MAIN, 'if (written) { n++; inner += add; }', 'if (written) { n++; }')], ['w-nest.says']),
    'onlyall': ([(MAIN, "if (!total || !cols || (rpp !== 'all' && !(page > 0))) return null;", "if (!total || !cols || rpp !== 'all') return null;")], ['w-500.note', 'w-pick.comes']),
    'nopagerpage': ([(MAIN, "var shown = (rpp === 'all' || noPager) ? total", "var shown = (rpp === 'all') ? total")], ['w-hid.note']),
    'limit25k': ([(MAIN, 'var _PNB_SAVE_CELLS = 5000,', 'var _PNB_SAVE_CELLS = 25000,')], ['w-500.note', 'w-all.note', 'w-hid.note']),
    'limit1k': ([(MAIN, 'var _PNB_SAVE_CELLS = 5000,', 'var _PNB_SAVE_CELLS = 1000,')], ['q-200.quiet', 'q-200wide.quiet', 'q-all.quiet']),
    'least0': ([(MAIN, 'if (shown <= _PNB_SAVE_ROWS_LEAST) return null;', ''), (MAIN, 'if (cells < _PNB_SAVE_CELLS) return null;', 'if (cells < 800) return null;')], ['q-few.quiet', 'q-50.quiet']),
    'always200': ([(MAIN, """data-to="' + cost.to + '">""", """data-to="200">""")], ['w-500.note', 'w-capwide.saved']),
    'stays-unticked': ([(MAIN, '            delete _pnbSaveChgOff.rowsPerPage;\r\n', ''), ], ['w-untick.fixed', 'w-untick.saved']),
    'snaplist': ([(MAIN, 'if (_pnbSnapReportRows) _pnbSnapReportRows = { val: to,', 'if (false) _pnbSnapReportRows = { val: to,')], ['w-snap.fixed', 'w-snap.saved']),
    'nocapword': ([(MAIN, "var capped = rpp === 'all' && !noPager &&", 'var capped = false &&')], ['w-cap.note', 'w-capwide.note']),
}

# ---- the stage, its server and the browser --------------------------------------------------------------------------------
stage = tempfile.mkdtemp(prefix='pnb_pgb_')
def put(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def fill_stage():
    html = mk_harness.build(read_t('index.php'))
    put('harness.html', html)
    put('help_stub.js', 'window.__HELP_STUB = "";\n')
    for f in ('seed.js', 'page.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
    extra = {}
    for name in ORDER:
        for i, s in enumerate(CASES[name]['steps']):
            if isinstance(s[2], tuple) and s[2][0] == 'open': extra['%s~%d' % (name, i)] = s[2][1]
    put('cfg.js', 'window.__PVALL = %s;\n' % json.dumps(dict({k: v['cfg'] for k, v in CASES.items()}, **extra)))
    for f in sorted(set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', html))):
        if not os.path.exists(os.path.join(stage, f)):
            shutil.copyfile(pick(os.path.join('css' if f.endswith('.css') else 'js', f)), os.path.join(stage, f))

hp, dp = free_port(), free_port()
srv = edge = None
def start():
    global srv, edge
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
    def wait(self, expr, sec=60):
        t = time.time()
        while time.time() - t < sec:
            try:
                if self.js(expr): return True
            except Exception: pass
            time.sleep(0.1)
        return False
    def go(self, cfg, qs):
        self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/harness.html?scn=x&pv=%s&id=lrfix%s' % (hp, cfg, qs)})
        if not self.wait('document.readyState === "complete" && !!window.PVT && location.search.indexOf(%s) >= 0' % json.dumps('pv=' + cfg + '&')): raise RuntimeError('the page did not load')
        if not self.js('PVT.settled()'): raise RuntimeError('the page did not settle: ' + json.dumps(self.js('PVT.state()'))[:700] + ' errors ' + json.dumps(self.js('PVT.errors()'))[:700])
    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, self.t['id']), timeout=10).read()
        except Exception: pass

def differs(got, want):
    if not isinstance(want, dict): return {} if got == want else {'': [got, want]}
    if not isinstance(got, dict): return {'': [got, want]}
    return {k: [got.get(k), v] for k, v in want.items() if got.get(k) != v}

def run_case(name):
    c, out, tab = CASES[name], [], Tab()
    try:
        tab.go(name, c['qs'])
        if show: print('   %s opened %s' % (name, json.dumps(tab.js('PVT.state()'))))
        for i, (check, new, do, want) in enumerate(c['steps']):
            got = None
            if isinstance(do, tuple) and do[0] == 'value': got = tab.js(do[1])
            elif isinstance(do, tuple) and do[0] == 'open':
                tab.go('%s~%d' % (name, i), do[2] + '&pvkeep=1'); got = tab.js('PVT.state()')
            elif isinstance(do, tuple) and do[0] == 'reload':
                b = tab.js('window.__pvBoot')
                tab.js('(%s, 1)' % do[1])
                if not tab.wait('window.__pvBoot > %d && !!window.PVT' % b, 15): got = 'the page did not reload'
                else: tab.js('PVT.settled()'); got = tab.js(do[2])
            else:
                if do: tab.js('(async () => { await (%s); await PVT.sleep(400); return PVT.settled(); })()' % do)
                got = tab.js('PVT.state()')
            d = differs(got, want)
            if show: print('   %s.%s %s' % (name, check, json.dumps(got)))
            out.append(('%s.%s' % (name, check), not d, new, 'got / wanted %s%s' % (json.dumps(d), ('   ' + json.dumps(got)[:420]) if '' not in d else '') if d else ''))
        err = tab.js('PVT.errors()')
        out.append((name + '.noErrors', not err, False, json.dumps(err)[:600] if err else ''))
    except Exception as e:
        out.append((name + '.ran', False, None, str(e)[:900]))   # the page itself broke: never counts as a check that caught something
    finally:
        tab.close()
    return out

def apply_mutant(name):
    edits, must = MUTANTS[name]
    texts = {}
    for rel, old, new in edits:
        s = texts.get(rel) or read_t(rel)
        if s.count(old) != 1: raise SystemExit('mutant %s: its text is there x%d: %r' % (name, s.count(old), old[:90]))
        texts[rel] = s.replace(old, new)
    return texts, must

rc = 1
try:
    fill_stage(); start()
    print('under test: %s' % (src_root if not control else src_root + ' (control)'))
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            texts, must = apply_mutant(m)
            for rel, s in texts.items(): put(os.path.basename(rel), s)
            res = [r for c in sorted({x.split('.')[0] for x in must}, key=ORDER.index) for r in run_case(c)]
            for rel in texts: shutil.copyfile(pick(rel), os.path.join(stage, os.path.basename(rel)))
            red = [a for a, p, _, _ in res if not p]
            dead = [a for a in red if a.endswith('.ran') or a.endswith('.noErrors')]
            good = not dead and all(x in red for x in must)
            ok += good; bad += not good
            print('  %s  mutant %-14s red: %s%s' % ('PASS' if good else 'FAIL', m, ' '.join(red), '' if good else '   MISSED ' + ' '.join(x for x in must if x not in red)), flush=True)
            if dead: print('        ' + ' | '.join('%s %s' % (a, d) for a, p, _, d in res if a in dead)[:900])
        print('SUMMARY mutants caught=%d missed=%d' % (ok, bad))
        rc = 0 if not bad else 1
    else:
        res = []
        for name in (scn_only.split(',') if scn_only else [n for n in ORDER]):
            t0 = time.time(); r = run_case(name); res += r
            for a, p, new, d in r: print('  %s  %-32s %s' % ('PASS' if p else 'FAIL', a, d[:900]), flush=True)
            if show: print('   (%s %.1f s)' % (name, time.time() - t0))
        failed = [a for a, p, _, _ in res if not p]
        print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(failed), len(failed), ' '.join(failed)))
        if control:
            green = [a for a, p, new, _ in res if new == control and p]
            red = [a for a, p, new, _ in res if new != control and not p]
            print('CONTROL: new checks green without the fix (unexpected): %s' % (' '.join(green) or 'none'))
            print('CONTROL: other checks red without the fix (unexpected): %s' % (' '.join(red) or 'none'))
            rc = 0 if not green and not red else 1
        else: rc = 0 if res and not failed else 1
    print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED'))
finally:
    for p in (edge, srv):
        try: p.kill()
        except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
sys.exit(rc)
