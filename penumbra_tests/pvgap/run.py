# The pinned columns of a pivot stay together (2026-12-28, pvgap). The second and the third stand where the headings before them end: a `left` in pixels, written by
# updateStickyColumnLayout() in js/main.js. Until that day some 20 callers did so, each after what it had done itself; when the page then got its scrollbar, the note icons
# came in or a label grew, the second column stood off: a thin gap after the first one, its right edge over the values. Here every such way is gone through on the real
# pivot (the button suite's page: the whole js/main.js), and how often the columns are placed is counted.
#   py -3 run.py [--app DIR] [--only ways,anew,calm,long,walk] [--lanes 3] [--seed 7] [--mutants [a,b]] [--firefox]        (without --app: what is live)
# ways   at rest and scrolled sideways, on wide, narrow, flat and shut pivots with one, two and three pinned columns; the shadow at the edge of the last one with them
# anew   the pivot drawn again, drawn while hidden, with fewer pinned columns and with none
# calm   placed for nothing: never; for a change: once; nothing measured after the first write (or the browser lays the whole table out once more)
# long   more than 1,000 rows: once the widths are at rest, not with every step of the window's edge
# walk   what a reader does in a pivot, 45 steps by chance on each of four (--seed N: other ones), the columns looked at after every step
import base64, collections, concurrent.futures as cf, json, os, re, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'jbtn')); sys.stdout.reconfigure(encoding='utf-8'); sys.dont_write_bytecode = True
import table, window
from table import PIVOT, SHUT
Table = __import__('firefox').Table if '--firefox' in sys.argv else table.Table
PROBE = open(os.path.join(HERE, 'probe.js'), encoding='utf-8').read(); a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only, lanes, seed = opt('--app', opt('--dir', window.LIVE)), opt('--only'), int(opt('--lanes', '3')), int(opt('--seed', '7')); app = app if app.startswith('\\\\') else os.path.abspath(app)

TWO, THREE = ('PROTOCOL TYPE', 'STATUS'), ('PROTOCOL TYPE', 'STATUS', 'TITLE')
PAGES = {'wide': (PIVOT(*TWO, cols=['TITLE']), ''), 'wide, three': (PIVOT('PROTOCOL TYPE', 'STATUS', 'PROTOCOL NO.', cols=['TITLE'], stickyColCount=3), ''), 'three': (PIVOT(*THREE, stickyColCount=3), ''), 'two of three': (PIVOT(*THREE), ''),
         'flat': (PIVOT(*TWO, rowLayout='flat'), ''), 'shut': (PIVOT(*THREE, stickyColCount=3), SHUT), 'one': (PIVOT(*TWO, stickyColCount=1), '')}
JOBS = [('ways', n, 'pvWays()') for n in PAGES] + [('anew', n, 'pvAnew()') for n in ('three', 'wide, three', 'flat')] + [('calm', n, 'pvCalm()') for n in ('three', 'wide', 'one')] + [('long', 'three', 'pvLong(900)'), ('long', 'three', 'pvLong(1300)')] + [('walk', n, 'pvWalk(%d, 45)' % (seed + i)) for i, n in enumerate(('three', 'wide, three', 'flat', 'two of three'))]
NAMES, HEAD = b'"penumbraKeptJournalFields","applyTheme"', b'    function updateStickyColumnLayout() {\r\n'
class Lab:   # a page's folder, its server and its browser; the function that places the columns counts its calls there
    def __init__(self):
        self.t = Table(app); self.f = os.path.join(self.t.d, 'main_jr.js'); s = open(self.f, 'rb').read()
        if s.count(NAMES) != 1 or s.count(HEAD) != 1: self.t.end(); raise SystemExit("RESULT: RED (the button suite's page gives the app's functions out in another way now, or updateStickyColumnLayout() begins otherwise)")
        self.src = s.replace(NAMES, NAMES + b',"updateStickyColumnLayout","applyDensity"').replace(HEAD, HEAD + b'        window.__PV_N = (window.__PV_N || 0) + 1;\r\n'); open(self.f, 'wb').write(self.src)
    def __enter__(self): return self
    def __exit__(self, *e): self.t.end()
    def plant(self, name, *faults):   # the page once more, with a fault in js/main.js
        s = self.src
        for old, new in faults:
            old, new = (x.replace('\n', '\r\n').encode() for x in (old, new))
            if s.count(old) != 1: raise SystemExit('RESULT: RED (the planted fault %s does not fit js/main.js: its words are there %d times: %s)' % (name, s.count(old), old.strip()[:90]))
            s = s.replace(old, new)
        h = open(os.path.join(self.t.d, 'harness.html'), encoding='utf-8').read(); l = 'src="main_jr.js"'
        if h.count(l) != 1: raise SystemExit('RESULT: RED (the page loads main_jr.js %d times)' % h.count(l))
        open(os.path.join(self.t.d, 'main~%s.js' % name), 'wb').write(s); open(os.path.join(self.t.d, '%s~harness.html' % name), 'w', encoding='utf-8').write(h.replace(l, 'src="main~%s.js"' % name)); return '%s~harness.html' % name
    def go(self, name, js, page='harness.html'):
        cfg, act = PAGES[name]; t = self.t; p = t.PAGE(t, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (t.hp, page, urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe='')), 1000, 900)
        try: p.ev('document.getElementById("admWrapper").style.display = "none"; 1'); p.ev(table.THEN % (act + ' (0, eval)(%s);' % json.dumps(PROBE))); return p.ev(js)
        finally:
            try: p.ev('localStorage.clear(); sessionStorage.clear(); 1')   # (what the app keeps of a shut group: the next page begins as new)
            except Exception: pass
            p.close()

if '--mutants' in a:   # what: (what to change), where to look, and what has to be red there
    W = lambda *w: 'pvWays(%s)' % json.dumps(list(w))
    FAULTS = {
        'unwatched': ([("heads.forEach(function (h) { _pvPin.ro.observe(h, { box: 'border-box' }); });", '')], 'three', W("the page's scrollbar"), "^the page's scrollbar$"),
        'first-alone': ([("heads.forEach(function (h) { _pvPin.ro.observe(", "heads.slice(0, 1).forEach(function (h) { _pvPin.ro.observe(")], 'wide, three', W('a longer label, column 2'), '^a longer label, column 2$'),
        'without-padding': ([(", { box: 'border-box' });", ');')], 'wide', W('more padding'), '^more padding$'),
        'hidden-unwatched': ([("        _pvPinWatch($firstColHeader.add($secondColHeader).get());\n\n        if (!$pivotTable.is(':visible'))\n            return;\n", "        if (!$pivotTable.is(':visible'))\n            return;\n        _pvPinWatch($firstColHeader.add($secondColHeader).get());\n")], 'wide, three', 'pvAnew()', '^drawn while hidden, then shown$'),
        'old-headings': ([("if (heads.length !== _pvPin.heads.length || heads.some(function (h, i) { return h !== _pvPin.heads[i]; })) {", "if (heads.length !== _pvPin.heads.length) {")], 'three', 'pvAnew()', '^drawn again, a narrower box$'),
        'as-many-kept': ([("if (heads.length !== _pvPin.heads.length || heads.some(", "if (heads.some(")], 'three', 'pvAnew()', '^none pinned: nothing is placed$'),
        'twice': ([("if (_pvPinWidths() === _pvPin.at) return;", '')], 'three', 'pvCalm()', 'not once more$'),
        'widths-forgotten': ([("        _pvPin.at = _pvPinWidths();", "        ")], 'three', 'pvCalm()', '^a taller heading: nothing is placed$'),
        'no-waiting': ([('t.rows.length > 1000', 't.rows.length > 100000')], 'three', 'pvLong(1300)', '^dragged: it waits$'),
        'waits-always': ([('t.rows.length > 1000', 't.rows.length > 0')], 'three', 'pvLong(900)', '^dragged: it follows$'),
        'never-after-it': ([('_pvPin.soon = setTimeout(updateStickyColumnLayout, 150);', ';')], 'three', 'pvLong(1300)', '^dragged, then at rest$'),
        'read-late': ([("                const thirdColOffset = firstColWidth + secondColWidth - 2;", "                const thirdColOffset = firstColWidth + $secondColHeader.outerWidth() - 2;")], 'three', 'pvCalm()', '^nothing is measured after the first write$'),
        'class-off-and-on': ([(".not(lastCol).removeClass('pivot-last-sticky');", ".removeClass('pivot-last-sticky');"), ("$pivotTable.find(lastCol).not('.pivot-last-sticky')", "$pivotTable.find(lastCol)")], 'three', 'pvCalm()', '^placed again: no class is touched$'),
        'edge-stays-behind': ([("            $pivotTable.find('.pivot-last-sticky').not(lastCol).removeClass('pivot-last-sticky');\n", '')], 'three', 'pvAnew()', '^2 left: the edge$'),
        'no-edge': ([("            $pivotTable.find(lastCol).not('.pivot-last-sticky').addClass('pivot-last-sticky');\n", '')], 'three', W(), '^at rest: the edge$'),
        'third-off': ([("firstColWidth + secondColWidth - 2;", "firstColWidth + secondColWidth - 6;")], 'wide, three', W(), '^at rest$'),
        'second-off': ([("(firstColWidth - 1) + 'px'", "(firstColWidth + 4) + 'px'")], 'three', W(), '^at rest$')}
    i = a.index('--mutants'); names = a[i + 1].split(',') if len(a) > i + 1 and not a[i + 1].startswith('--') else list(FAULTS); t0 = time.time(); bad = 0
    def some(ns):
        global bad
        with Lab() as lab:
            for n in ns:
                what, page, js, red = FAULTS[n]; r = [x for x in lab.go(page, js, lab.plant(n, *what))['res'] if not x[1]]; hit = [x for x in r if re.search(red, x[0])]; bad += not hit
                print('%s  %-18s %s' % ('caught' if hit else 'MISSED', n, '%s: %s' % (hit[0][0], hit[0][2][:90]) if hit else 'red: %s' % [x[0] for x in r][:4]), flush=True)
    with cf.ThreadPoolExecutor(lanes) as ex: [f.result() for f in [ex.submit(some, names[i::lanes]) for i in range(lanes) if names[i::lanes]]]
    print('%d faults, %d missed, %d s' % (len(names), bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)

jobs = [j for j in JOBS if not only or j[0] in only.split(',')]; todo = sorted(jobs, key=lambda j: ('walk', 'anew', 'ways', 'calm', 'long').index(j[0])); t0 = time.time(); count, bad, errs, moved, did = collections.Counter(), collections.defaultdict(list), [], collections.defaultdict(float), collections.Counter()
def lane(_):   # one browser a lane, for one job after the other
    while todo:
        with Lab() as lab:
            while todo:
                try: part, name, js = todo.pop(0)
                except IndexError: return
                try: r = lab.go(name, js)
                except Exception as e: errs.append('%s, %s: %s' % (part, name, str(e)[:300])); break   # (a browser of its own for the next)
                count[part] += len(r['res']); [bad[part].append('%s, %s: %s' % (name if part != 'long' else js, n, more)) for n, good, more in r['res'] if not good]
                for k, v in r['moved'].items(): moved[k] = max(moved[k], v)
                did.update(r.get('did', {}))
with cf.ThreadPoolExecutor(lanes) as ex: list(ex.map(lane, range(min(lanes, len(jobs)))))
FLOOR = {'ways': 200, 'anew': 39, 'calm': 21, 'long': 10, 'walk': 140}; fail = len(errs)
STEPS = ['a group shut or opened', 'sorted', 'searched', 'another width', "the page's scrollbar", 'another density', 'another theme', 'a heading clicked twice', 'the note icons']
MUST = ["the page's scrollbar", "the box's scrollbar", 'the note icons come', 'the note icons go', 'a narrower box', 'a longer label, column 1', 'a longer label, column 2', 'a longer heading', 'bigger letters', 'more padding', 'hidden, narrower, shown']
for p in ('ways', 'anew', 'calm', 'long', 'walk'):
    if not any(j[0] == p for j in jobs): continue
    short = ['only %d checks, not %d' % (count[p], FLOOR[p])] * (count[p] < FLOOR[p]) + (['%s: no width changed by it (%.1f px)' % (k, moved.get(k, 0)) for k in MUST if moved.get(k, 0) < 2] if p == 'ways' else ['%s: done only %d times' % (k, did[k]) for k in STEPS if did[k] < 4] if p == 'walk' else [])   # (a way that moves nothing shows nothing)
    print('%-5s %3d checks: %s' % (p, count[p], 'as it should be' if not bad[p] and not short else '%d RED' % (len(bad[p]) + len(short)))); fail += len(bad[p]) + len(short)
    for x in bad[p] + short: print('FAIL %s: %s' % (p, x))
for e in errs: print('FAIL ' + e)
print('TOTAL pass=%d fail=%d, %d s' % (sum(count.values()) - sum(map(len, bad.values())), fail, time.time() - t0)); print('RESULT: ' + ('RED' if fail or not jobs else 'GREEN')); sys.exit(1 if fail or not jobs else 0)
