# =============================================================================
# NAMES ON THE HIGHLIGHTED ROW, AND THE KEYBOARD'S FRAME ("rowlinks", 2026-12-28): a link in the row under the pointer can be read on every theme (4.5:1), and
# the frame round what the keyboard has reached is whole, on all four sides, and stands out (3:1): in a pivot's labels, in the headings, everywhere in the
# three tables. README section 5.
#
#   py -3 run.py                  everything, on the live webroot (two to three minutes)
#   py -3 run.py --app D          a build laid out like the webroot
#   py -3 run.py --only a,b       these parts: links, own, cells, frames, keys, heads, calm
#   py -3 run.py --themes a,b     these themes alone (terminal, dark-blue ...)
#   py -3 run.py --mutants [a,b]  the planted faults (mutants.py), each must turn its part red
#   py -3 run.py --firefox        the same in the installed Firefox
#   py -3 run.py --all            also what is left as it is (LEFT), with its numbers
#   py -3 run.py --lanes 2        fewer at a time, on a busy PC (4)
#
# links    a linked name, and a value of a column that filters at a click, in the table, in groups, in a pivot (its groups shut, its labels that light up): at rest,
#          with the pointer on its row, on another cell of the row, on the link, with the keyboard on it, both, pressed: by picture
# own      what keeps a ground of its own in that row, and so its colour: a nested table, a row and a pivot's label just jumped to, a comparison's changed value, a
#          data bar; and "Restore" in the report list, whose rows have the same highlight
# cells    every kind of body cell on seven pages (a pivot's totals and its shut groups with them), lit: a link and the frame in it would stand out from what is behind it, whatever
#          rule paints that; and so would the cell's own frame, at rest and lit
# frames   the keyboard's frame round every kind of thing in the three tables' rows, side by side, in three densities, and on the highlighted row on every theme;
#          in a label or a tall row pinned under the heading; in a nested table
# keys     the frame of the cell the arrow keys are in: at the edges, between two rows, on a fill, at rest and in the highlighted row
# heads    the frame of the headings, pinned in their box, one of them sorted, and of what stands in them (a link, the box that ticks a column), on every theme; of the report list's and a breakdown's headings
# calm     the room for the frame (a pivot's labels and linked headings, a tall row's cells) moves nothing and is not there on paper; the focus changes no box there (the browser would lay the whole table out again), a name does not scroll to its
#          arrow, a link beyond the cut comes into view; a long name stays in its cell; the active cell in a row that a rule has filled; a theme's own color for such links reaches them, and what has a ground of its own keeps its own; in Windows High Contrast the frame is
#          the system's
# The themes are read from the app's themes_config.php. Needs the folder jbtn beside this one, and what that needs. Writes under %TEMP% only, and removes it.
# =============================================================================
import base64, collections, concurrent.futures as cf, io, json, os, re, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'jbtn')); sys.stdout.reconfigure(encoding='utf-8')
import table, window
from PIL import Image, ImageChops
from table import STATES, GROUPED, PIVOT, SHUT, lum
Table = __import__('firefox').Table if '--firefox' in sys.argv else table.Table
PROBE = open(os.path.join(HERE, 'probe.js'), encoding='utf-8').read()
a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only, want, lanes = opt('--app', opt('--dir', window.LIVE)), opt('--only'), opt('--themes'), int(opt('--lanes', '4')); app = app if app.startswith('\\\\') else os.path.abspath(app); want = want.split(',') if want else None

# --- links and own: states of the button suite's page, measured by what measures its buttons
DO = lambda js: ' (0, eval)(%s); %s;' % (json.dumps(PROBE), js); PLAN = lambda *s: DO('rlLinks(%s)' % json.dumps(s))
C = dict(STATES['cells'][0], set={'visibleColumns': [0, 1, 2, 3, 4]}); P = '#pivotResultTable tbody '; OWN = 'window.BTN_SEL = ".lk"; '
STATES.update({
    'l-flat': (C, PLAN(('#container-parent tbody td', ['link', 'cflt', 'text'], 2, 1)), '#container-parent', '.lk', 1700),   # (a row's last cell lies under the shadow at the box's edge)
    'l-group': (GROUPED(3), PLAN(('#groupedResultsContainer tbody td', ['link', 'cflt', 'text'], 2)), '#groupedResultsContainer', '.lk', 1700),
    'l-paste': (C, PLAN(('#container-parent tbody tr:nth-child(2) td', ['pasted'], 2)), '#container-parent', '.lk', 1700),
    'l-shut': (PIVOT('PROTOCOL TYPE', 'STATUS', 'TITLE'), SHUT + PLAN((P + 'tr.pivot-group-summary-row td[data-row-field]', ['shut'], 1), (P + 'td[data-row-field="2"]', ['inner'], 2)), '#pivotResultTable', '.lk', 1000),
    'l-ones': (PIVOT('PROTOCOL NO.', 'STATUS', 'PROTOCOL TYPE'), PLAN((P + 'td[data-row-field="0"]', ['tall'], 1), (P + 'td[data-row-field="1"][rowspan="1"]', ['label'], 2), (P + 'td[data-row-field="2"]', ['inner'], 2)), '#pivotResultTable', '.lk', 1000),
    'own': (GROUPED(3), OWN + DO('rlOwn()'), '#groupedResultsContainer', '', 0, 'mBtn'),
    'own-pivot': (PIVOT('PROTOCOL NO.', 'STATUS', 'PROTOCOL TYPE'), OWN + DO('rlOwnPivot()'), '#pivotResultTable', '', 0, 'mBtn'),
    'own-list': (C, OWN + DO('rlList()'), '#serverReportListTable', '', 0, 'mBtn')})
# --- cells: seven pages; no fading from one theme to the next here, so no waiting for it
CELLS = {'cells': STATES['cells'][:2], 'grouped': STATES['grouped'][:2], 'pivot': STATES['pivot'][:2], 'pivotflat': STATES['pivotflat'][:2], 'pivotones': STATES['pivotones'][:2], 'totals': (PIVOT('PROTOCOL TYPE', 'STATUS', cols=['TITLE']), ''), 'shut': (PIVOT('PROTOCOL TYPE', 'STATUS', 'TITLE'), SHUT)}
def cells(lab, name, themes=None, page='harness.html'):
    cfg, act = CELLS[name]; p = lab.PAGE(lab, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (lab.hp, page, urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe='')), 1400, 900)
    try:
        p.ev(table.THEN % (act + DO('pseudoReady()'))); p.ev('(function () { var s = document.createElement("style"); s.textContent = "*, *::before, *::after { transition: none !important; }"; document.head.appendChild(s); })(); 1')
        return [(th, *x) for th in themes or p.ev('THEMES') for x in p.ev('setTheme(%s); rlCells()' % json.dumps(th))]
    finally: p.close()
def dim(x): return ['a link %.1f:1' % x[2]] * (x[2] < 4.5) + ['the frame %.1f:1' % x[3]] * (x[3] < 3) + ["the cell's own frame %.1f:1" % x[5]] * (x[5] < 3) + ["the cell's own frame at rest %.1f:1" % x[7]] * (x[7] < 3) + ["the cell's own frame %d px from where it belongs" % x[6]] * (x[6] != 0)
# --- frames, keys and heads: two pictures of each, one with the focus on it
WHERE = {'pivot': (STATES['pivot'][0], STATES['pivot'][1], P + 'td[data-row-field]', '#pivotResultTable'), 'pivotshut': (STATES['pivotshut'][0], SHUT, P + 'td[data-row-field]', '#pivotResultTable'), 'pivotones': (STATES['pivotones'][0], '', P + 'td[data-row-field]', '#pivotResultTable'),
         'pivotflat': (STATES['pivotflat'][0], STATES['pivotflat'][1], P + 'td[data-row-field]', '#pivotResultTable'), 'grouped': (GROUPED(3), STATES['grouped'][1], '#groupedResultsContainer tbody td', '#groupedResultsContainer'), 'cells': (STATES['cells'][0], '', '#container-parent tbody td', '#container-parent'), 'totals': (PIVOT('PROTOCOL TYPE', 'STATUS', cols=['TITLE']), '', '', '#pivotResultTable'), 'list': (C, DO('rlList()'), '', '#RLLIST'), 'drill': (C, DO('rlDrill()'), '', '#RLDRILL')}
THINGS = {'': ':is(tbody, .group-header) :is(a[href], button, [tabindex="0"], input)', 'lit': 'tbody td:is(:not([rowspan]), [rowspan="1"]) :is(a.lk, a.hand, .pivot-collapse-toggle, .journal-pvnote-btn, .journal-toggle-box)', 'nested': '.nested-json-cell a'}
HEADS = {'cells': '#tableHeader th[data-colname]', 'grouped': '.group-content > table > thead th[data-colname]', 'pivot': 'thead th', 'list': 'thead th', 'drill': 'thead th'}
SIDES = ('top', 'right', 'bottom', 'left'); ct = lambda p, q: (max(lum(p), lum(q)) + .05) / (min(lum(p), lum(q)) + .05)
# one side of the frame, without its corners: how much of it is there, and how well it stands out from what lies inside it (the median), read next to it; in a heading and on a fill from what lies outside it too
# (a line at the very edge of a sorted heading runs into the heading beside it), but for a heading's foot, where a theme may have a line of its own; one that lies close to a word: from the better of the two
def side(before, after, f, s):
    (l, t, r, b), w, o = f['r'], f['w'], f['o']; hor = s in ('top', 'bottom'); lo, hi = (l, r) if hor else (t, b); lo, hi = int(round(lo)), int(round(hi)); k = min(6, (hi - lo) // 3); W, H = after.size; pa, pb = before.load(), after.load(); there, cs, ink, same = 0, [], [], []
    out = {'top': -1, 'left': -1, 'bottom': 1, 'right': 1}[s]; edge = {'top': t, 'left': l, 'bottom': b, 'right': r}[s] + out * o   # where the line begins, on its inner side
    line = [int(round(edge)) + i for i in ((-int(w) - 1, *range(-int(w), 1), 1) if out < 0 else (-1, *range(0, int(w)), int(w)))]
    for x in range(lo + k, hi - k):
        at = [q for q in (((x, y) if hor else (y, x)) for y in line) if 0 <= q[0] < W and 0 <= q[1] < H]; got = [q for q in at if max(abs(pa[q][i] - pb[q][i]) for i in range(3)) > 24]
        there += bool(got) and len(got) + sum(max(abs(pb[g][i] - pb[got[0]][i]) for i in range(3)) <= 24 for g in at if g not in got) >= w   # (a border that has the frame's color already is part of it)
        if got:
            q = got[len(got) // 2]; at = lambda g: out * (g[1] if hor else g[0]); ends = [(min(got, key=at), -out)] + [(max(got, key=at), out)] * (o == 0 or f['rim'] and not (f['head'] and s == 'bottom')); near = [(g[0], g[1] + d) if hor else (g[0] + d, g[1]) for g, d in ends]
            cs.append((max if o == 0 else min)(ct(pb[q], pb[n]) if 0 <= n[0] < W and 0 <= n[1] < H else 0 for n in near)); ink.append(pb[q])
        else: same.append(at)
    if ink: c = sorted(ink)[len(ink) // 2]; there += sum(sum(max(abs(pb[g][i] - c[i]) for i in range(3)) <= 24 for g in at) >= w for at in same)   # (nothing changes where the line runs over a sort arrow of its own color, as in Firefox: it is whole there too)
    cs.sort(); return round(100 * there / max(1, hi - lo - 2 * k)), round(cs[len(cs) // 2], 1) if cs else 0
def shots(p, i, lit):   # the thing without the focus and with it, each a picture of the place round it alone; and where the thing stands in them
    f = p.ev('rlFocus(%d, false, %s)' % (i, json.dumps(lit))); l, t, r, b = f['r']; x, y = max(0, int(l) - 8), max(0, int(t) - 8); box = {'x': x, 'y': y, 'width': min(1400, int(r) + 10) - x, 'height': int(b) + 10 - y}
    def one():
        d = p.call('Page.captureScreenshot', {'format': 'png', 'clip': dict(box, scale=1)}) if hasattr(p, 'call') else p.b.b.cmd('browsingContext.captureScreenshot', {'context': p.b.b.ctx, 'clip': dict(box, type='box')})
        return Image.open(io.BytesIO(base64.b64decode(d['data']))).convert('RGB')
    before = one(); on = 'rlFocus(%d, true, %s)' % (i, json.dumps(lit)); p.ev(on); after = one(); f = p.ev(on); l, t, r, b = f['r']; p.ev('rlFocus(%d, false, false)' % i);   # (where it stands: asked once it is drawn with the focus)
    return before, after, dict(f, r=[l - x, t - y, r - x, b - y])
# mode: '' what stands in the rows, 'lit' in the highlighted row; 'nested'; 'pinned' under the heading; 'keys' the cell the arrow keys are in, 'keys lit' in the highlighted row; 'heads'
def frames(lab, name, dens=('regular',), themes=('default',), mode='', page='harness.html'):
    cfg, act, cells, root = WHERE[name]; c = urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe=''); out = []; heads, lit, low = mode == 'heads', 'lit' in mode, mode in ('heads', 'pinned')
    more = DO('rlOwn()') if mode == 'nested' else (PLAN((cells, ['link'], 99)) if cells else DO('1')) + (' rlTall("#container-parent tbody td");' if name == 'cells' and not low else '') + (' rlHand();' if mode == 'lit' and name == 'grouped' else '')
    ask = {'heads': 'rlHeads(%s, %s)' % (json.dumps(root), json.dumps(HEADS.get(name))), 'keys': 'rlKeys(%s)' % json.dumps(root), 'pinned': 'rlPinned(%s)' % json.dumps(root)}.get(mode.split(' ')[0]) or 'rlThings(%s, %s)' % (json.dumps(root), json.dumps(THINGS[mode]))
    for dn in dens:
        p = lab.PAGE(lab, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (lab.hp, page, c), 1400, 760 if low else 900)
        try:   # the rows of one height, as the app has them (Consistent Row Height; without it where a tall row is asked for), and the table alone on the page
            p.ev('document.getElementById("admWrapper").style.display = "none"; document.body.classList.remove("density-compact", "density-easy-read"); document.body.classList.toggle("disable-auto-expand", %s); %s; 1' % (json.dumps(mode == 'pinned' and name == 'cells'), 'document.body.classList.add("density-%s")' % dn if dn != 'regular' else '0'))
            p.ev(table.THEN % (act + more))
            p.ev('(function () { var e = document.querySelector(%s); while (e && e !== document.body) { [].forEach.call(e.parentElement.children, function (x) { if (x !== e && !/SCRIPT|STYLE|LINK/.test(x.tagName)) x.style.display = "none"; }); %s e = e.parentElement; } window.scrollTo(0, 0); })(); 1' % (json.dumps(root), '' if low else 'e.style.maxHeight = "none";'))
            p.ev('pseudoReady(); (function () { var s = document.createElement("style"); s.textContent = "#groupedResultsContainer .group-header%s { position: static !important; }"; document.head.appendChild(s); })(); 1' % ('' if low else ', #groupedResultsContainer th')); time.sleep(.6)
            if heads: p.ev(ask)   # (a first time: the links in the headings are put there, which changes the columns' widths; the pinned ones get their places after that)
            for th in themes or p.ev('THEMES'):
                p.ev('setTheme(%s); 1' % json.dumps(th)); time.sleep(.35); p.ev('__JR.updateStickyColumnLayout(); 1'); time.sleep(.05)   # the page goes from one theme to the next in steps; then a pivot's pinned columns get their places anew
                for i, k in enumerate(p.ev(ask)):
                    before, after, f = shots(p, i, lit)
                    out.append((name, dn, th, k + (' lit' if lit else ''), [side(before, after, f, s) for s in SIDES] if f['s'] != 'none' and f['w'] else [(0, 0)] * 4))
            for e in p.ev('ERR') or (): out.append((name, dn, '', 'error: ' + str(e)[:200], [(0, 0)] * 4))
        finally: p.close()
    return out
def flaw(x): return ['%s %d %%' % (s, v[0]) for s, v in zip(SIDES, x[4]) if v[0] < 95] + ['%s %.1f:1' % (s, v[1]) for s, v in zip(SIDES, x[4]) if v[0] >= 95 and v[1] < (HEADLEFT.get(x[2], 3) if 'heading' in x[3] else 3)]
def still(p):   # nothing round the thing with the focus is drawn anew but its frame: the cut text, its dots, the signs beside it
    out = []
    for i in range(p.ev('rlStill()')):
        p.ev('rlFocus(%d, false, false); 1' % i); a = p.photo(); f = p.ev('rlFocus(%d, true, false)' % i); b = p.photo(); p.ev('rlFocus(%d, false, false); 1' % i); q = [int(round(v)) for v in p.ev('rlBox(%d)' % i)]; d = ImageChops.difference(a.crop(q), b.crop(q)).convert('L').point(lambda v: 255 if v > 24 else 0).getbbox(); m = f['o'] + f['w'] + 1; l, t, r, u = f['r']
        if not d: out.append('still: no frame at all round thing %d' % i)
        elif d[0] + q[0] < l - m or d[1] + q[1] < t - m or d[2] + q[0] > r + m or d[3] + q[1] > u + m: out.append('still: more than the frame changes round thing %d: %s, the frame %s' % (i, [d[0] + q[0], d[1] + q[1], d[2] + q[0], d[3] + q[1]], [round(v) for v in (l - m, t - m, r + m, u + m)]))
    return out
def spill(p):   # a long name stays in its label's cell: by picture
    out, i = [], 0
    while (s := p.ev('rlSpilt(%d)' % i)):
        i += 1; m = None; q = [int(round(v)) for v in s[1:]]
        for c, f in zip(p.photo().split(), (lambda v: v > 200, lambda v: v < 90, lambda v: v > 200)): c = c.point(lambda v, f=f: 255 * f(v)); m = c if m is None else ImageChops.multiply(m, c)
        n = m.crop(q).histogram()[255]; m.paste(0, q); b = m.getbbox()
        if b or n < 40: out.append('spill: a long name in a label cell %s: %s' % (s[0], 'seen beyond its cell, %s, the cell %s' % (b, q) if b else 'hardly to be seen (%d)' % n))
    return out
def calm(lab, page='harness.html', one=''):
    out = []
    keys = lambda p, n: ([[p.call('Input.dispatchKeyEvent', dict({'type': t, 'key': 'Tab', 'code': 'Tab', 'windowsVirtualKeyCode': 9})) for t in ('rawKeyDown', 'keyUp')] if hasattr(p, 'call') else p.b.key('Tab') for _ in range(n)], time.sleep(.2))
    for name, js in (('pivot', 'rlCalm()'), ('pivot', 'rlFar()'), ('pivot', 'rlStep()'), ('pivot', 'rlSpill(["with a label box, over rows", "without a label box"])'), ('pivotflat', 'rlSpill(["without a label box"])'), ('pivotshut', 'rlSpill(["with a label box"])'), ('totals', 'rlFill("#pivotResultTable")'), ('cells', 'rlFill("#container-parent")'), ('grouped', 'rlFill("#groupedResultsContainer")'), ('cells', 'rlOpened()'), ('grouped', 'rlKeeps()'), ('cells', 'rlTick()'), ('cells', 'setTheme("terminal"); rlNew()')):
        if one not in js: continue
        cfg, act = WHERE[name][:2]; act += PLAN((WHERE[name][2], ['link'], 9)) if 'rlNew' in js else ''; p = lab.PAGE(lab, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (lab.hp, page, urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe='')), 1400, 900)
        try:
            p.ev('document.getElementById("admWrapper").style.display = "none"; document.body.classList.remove("disable-auto-expand"); 1'); p.ev(table.THEN % (act + DO('pseudoReady()'))); out += p.ev(js)
            if 'rlFar' in js: keys(p, 2); out += p.ev('rlFarSeen()')   # with real keys
            if 'rlStep' in js: keys(p, 1); out += p.ev('rlStepSeen()')
            if 'rlSpill' in js: out += spill(p)
            if 'rlCalm' in js:
                time.sleep(.3); out += still(p)
                if hasattr(p, 'call'): p.call('Emulation.setEmulatedMedia', {'media': 'print'}); out += p.ev('rlPaper()')
            if 'rlNew' in js and hasattr(p, 'call'): p.call('Emulation.setEmulatedMedia', {'features': [{'name': 'forced-colors', 'value': 'active'}]}); out += p.ev('rlForced()')   # (Edge alone can be told so)
        finally: p.close()
    return out
class Lab:   # a page's folder, its server and its browser
    def __init__(self):
        self.t = Table(app); f = os.path.join(self.t.d, 'main_jr.js'); s = open(f, 'rb').read(); n = b'"penumbraKeptJournalFields","applyTheme"'
        if s.count(n) != 1: raise SystemExit("RESULT: RED (the button suite's page gives the app's functions out in another way now)")
        open(f, 'wb').write(s.replace(n, n + b',"updateStickyColumnLayout","updateStickyRowText"')); P = self.t.PAGE
        class Own(P):   # without the app's notice (it would lie over a link for its first seconds, which was then left out); and a page forgets, before it goes, what the app keeps in the browser (a collapsed group): the next one begins as new, whatever ran before it
            def __init__(self, *a, **k): P.__init__(self, *a, **k); self.ev('(function () { var s = document.createElement("style"); s.textContent = "#action_overlay { display: none !important; }"; document.head.appendChild(s); })(); 1')
            def close(self):
                try: self.t.missed = self.ev('window.rlMissed ? rlMissed() : []'); self.ev('localStorage.clear(); sessionStorage.clear(); 1')
                except Exception: pass
                P.close(self)
        self.t.PAGE = Own
    def __enter__(self): return self.t
    def __exit__(self, *e): self.t.end()
# left as it is, with what it had on 2026-12-28 as its floor: a value that filters at a click on Neon Pulse (its brand pink); a link in a pasted row, whose yellow
# wash lies over every ground; a link on the amber of a row or a label just jumped to, and of a comparison's changed value (weak without the pointer too); Hello Kitty's nested table
LEFT = [('cflt', {'neon-pulse': 4.0}), ('pasted', {'wolfpack-dark': 3.3, 'dark-blue': 4.0, 'amethyst': 4.0, 'hello-kitty': 4.1, 'harbor': 4.3}), ('nested', {'hello-kitty': 4.4}),
        ('(jumped|flash)', {'wolfpack-dark': 3.1, 'hello-kitty': 4.0, 'harbor': 4.1, 'wolfpack': 4.2}), ('changed', {'wolfpack-dark': 3.3, 'amethyst': 3.9, 'harbor': 4.4})]
HEADLEFT = {'neon-pulse': 2.4}   # white on its bright headings: that theme's own way (the frame has the color of the heading's text)
def left(x): return any(re.search(r'lk-%s(?![\w-])' % k, x[2]) and x[5] >= d.get(x[0], 99) for k, d in LEFT)

if '--mutants' in a:
    from mutants import FAULTS
    i = a.index('--mutants'); names = a[i + 1].split(',') if len(a) > i + 1 and not a[i + 1].startswith('--') else [n for n in FAULTS if '--firefox' in sys.argv or not n.startswith('fx-')]; t0 = time.time(); bad = 0   # (fx-: a rule for Firefox alone)
    def turn(t):   # Firefox's copies of the sheets have no comments, and the classes for the pointer and the keyboard written into them (jbtn's firefox.py)
        t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
        for x, y in __import__('firefox').MAP: t = re.sub(x, y, t)
        return t
    if '--firefox' in sys.argv: FAULTS = {n: (f[0], turn(f[1]), turn(f[2]), *f[3:]) for n, f in FAULTS.items()}
    def some(ns):
        global bad
        with Lab() as lab:
            for n in ns:
                sheet, old, new, part, what, theme, red = FAULTS[n]; page = lab.plant(n, sheet, old, new); th = [theme]
                if part in ('links', 'own'): r = ['%s %s %.2f' % (x[1], x[2], x[5]) for x in lab.measure(what, th, page)['low'] if not left(x)]
                elif part == 'calm': r = calm(lab, page, what)
                elif part == 'cells': r = ['%s: %s' % (x[1], ', '.join(dim(x))) for x in cells(lab, what, th, page) if dim(x)]
                else: r = ['%s: %s' % (x[3], ', '.join(flaw(x))) for x in frames(lab, what.split(':')[0], (what.split(':')[1],) if ':' in what else ('regular',), th, {'frames': ''}.get(part, part), page) if flaw(x)]
                hit = [x for x in r if re.search(red, x)]; bad += not hit; print('%s  %-16s %s' % ('caught' if hit else 'MISSED', n, hit[0][:120] if hit else 'red: %s' % r[:3]), flush=True)
    with cf.ThreadPoolExecutor(lanes) as ex: [f.result() for f in [ex.submit(some, names[i::lanes]) for i in range(lanes) if names[i::lanes]]]
    print('%d faults, %d missed, %d s' % (len(names), bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)

PARTS = ('links', 'own', 'cells', 'frames', 'keys', 'heads', 'calm'); parts = [p for p in PARTS if not only or p in only.split(',')]; t0 = time.time(); res = {p: [] for p in parts}; count = collections.Counter(); kinds = collections.defaultdict(set); errs = []
def reads(lab, part, name):
    r = lab.measure(name, want); errs.extend('%s: planted, but not measured: %s' % (name, x) for x in getattr(lab, 'missed', ()))
    count[part] += r['n']; kinds[part] |= {re.search(r'lk-[\w-]+', k)[0] for k in r['kinds'] if 'lk-' in k}; errs.extend('%s: %s' % (name, str(e)[:200]) for e in r['err']); res[part] += [(left(x), '%s %s' % (x[1], re.search(r'lk-[\w-]+', x[2])[0]), x[0], x[5], '%s on %s in %s' % (x[6], x[7], name)) for x in r['low']]
def looks(lab, part, name, *more):
    for x in frames(lab, name, *more): count[part] += 4; kinds[part].add('%s: %s' % (name, x[3])); f = flaw(x); f and res[part].append((False, '%s: %s' % (name, x[3]), x[2], min(v[0] for v in x[4]), '%s (%s)' % (', '.join(f), x[1])))
def grounds(lab, part, name):
    for x in cells(lab, name, want): count[part] += 4; kinds[part].add(x[1]); d = dim(x); d and res[part].append((False, x[1], x[0], round(min(x[2], x[3], x[5], x[7]), 2), '%s on %s in %s' % (', '.join(d), x[4], name)))
def rest(lab):
    r = calm(lab); count['calm'] += 48; kinds['calm'].add('a label'); res['calm'] += [(False, x, 'default', 0, '') for x in r]
D3 = ('regular', 'compact', 'easy-read'); jobs = []   # the long ones first: the lanes end together
SOME = [t for t in ('default', 'graphite-brass', 'dark-blue', 'wolfpack-dark', 'light-sepia') if not want or t in want] or want
if 'heads' in parts: jobs += [(looks, 'heads', n, ('regular',), want, 'heads') for n in HEADS]
if 'frames' in parts: jobs += [(looks, 'frames', n, ('regular',), want, 'lit') for n in ('pivotones', 'grouped')]
if 'links' in parts: jobs += [(reads, 'links', n) for n in ('l-flat', 'l-group', 'l-ones', 'l-shut', 'l-paste')]
if 'frames' in parts: jobs += [(looks, 'frames', n, D3, (want or ['default'])[:1]) for n in WHERE if WHERE[n][2]] + [(looks, 'frames', n, D3, (want or ['default'])[:1], 'pinned') for n in ('pivot', 'cells')] + [(looks, 'frames', 'grouped', D3, (want or ['default'])[:1], 'nested')]
if 'keys' in parts: jobs += [(looks, 'keys', n, ('regular',), SOME, m) for n in ('cells', 'grouped', 'totals') for m in ('keys lit', 'keys')]
if 'heads' in parts: jobs += [(looks, 'heads', n, ('compact', 'easy-read'), (want or ['default'])[:1], 'heads') for n in ('cells', 'grouped', 'pivot')]
if 'own' in parts: jobs += [(reads, 'own', n) for n in ('own', 'own-pivot', 'own-list')]
if 'cells' in parts: jobs += [(grounds, 'cells', n) for n in CELLS]
if 'calm' in parts: jobs += [(rest,)]
def lane(_):   # one browser a lane, for one job after the other
    while jobs:
        with Lab() as lab:
            while jobs:
                try: j = jobs.pop(0)
                except IndexError: return
                try: j[0](lab, *j[1:])
                except Exception as e: errs.append('%s: %s' % (j[1:3], str(e)[:300])); break   # (a browser of its own for the next)
with cf.ThreadPoolExecutor(lanes) as ex: list(ex.map(lane, range(min(lanes, len(jobs)))))
FLOOR = {'links': (8, 154), 'own': (11, 72), 'cells': (18, 120), 'frames': (56, 57), 'keys': (24, 21), 'heads': (17, 74), 'calm': (1, 0.5)}   # kinds, checks a theme: fewer is red (links and own: every one there is)
MUST = {'links': 'lk-link lk-cflt lk-pasted lk-text lk-tall lk-label lk-inner lk-shut', 'own': 'lk-nested lk-nested-text lk-jumped lk-jumped-text lk-changed lk-changed-text lk-bar lk-flash lk-flash-text lk-restore',
        'cells': 'table tr > td|group tr > td.journal-notes-col|pivot tr > td.pivot-grand-total|pivot tr.pivot-group-summary-row.pivot-group-summary-level-0 > td.pivot-sticky-col label 0',
        'frames': 'pivot: link in label 0 tall|pivot: pivot-collapse-toggle in label 0 tall|pivot: journal-pvnote-btn in label 0 tall|pivotshut: link in label 0 shut|pivotones: link in label 1 lit|pivotones: pivot-collapse-toggle in label 1 lit|grouped: link in cell lit|cells: link in cell'
                  '|grouped: link by hand in cell lit|grouped: link in a nested table in cell|pivot: pinned: link|pivot: pinned: pivot-collapse-toggle|pivot: pinned: journal-pvnote-btn|cells: pinned: link|cells: pinned: journal-notes-btn',
        'keys': 'cells: the first cell|cells: a cell between two rows|cells: the last cell of a row|cells: a cell with a fill lit|grouped: a cell between two rows lit|totals: a tall label|totals: a cell with a fill',
        'heads': 'cells: the first heading|cells: a sorted heading|cells: the box in a heading|grouped: the box in a sorted heading|pivot: a heading between two|pivot: a link in a heading|pivot: a link in a sorted heading|list: the first heading|drill: the first heading'}
fail, themes = 0, len(want) if want else 22
for p in parts:
    red = collections.defaultdict(list); quiet = collections.defaultdict(list); f = FLOOR[p]
    for q, k, th, v, w in res[p]: (quiet if q else red)[k].append((v, th, w))
    short = ['only %d kinds, not %d' % (len(kinds[p]), f[0])] * (len(kinds[p]) < f[0]) + ['only %d checks, not %d' % (count[p], f[1] * themes)] * (count[p] < f[1] * themes) + ['%s was not there' % m for m in re.split(r'\|' if '|' in MUST.get(p, '') else ' ', MUST.get(p, '')) if m and m not in kinds[p]]
    fail += len(red) + len(short); print('%-7s %3d kinds, %5d checks: %s' % (p, len(kinds[p]), count[p], 'as it should be' if not red and not short else '%d RED' % (len(red) + len(short))))
    for x in short: print('FAIL %s: %s' % (p, x))
    for d, w in ((red, 'FAIL'), (quiet if '--all' in a else {}, 'left')):
        for k, v in sorted(d.items()): v.sort(); print('%s %s: %s | %s' % (w, k, ', '.join('%s %s' % (x[1], x[0]) for x in v)[:220], v[0][2]))
for e in errs: print('FAIL ' + e); fail += 1
print('TOTAL pass=%d fail=%d, %d s' % (sum(count.values()), fail, time.time() - t0)); print('RESULT: ' + ('RED' if fail or not parts else 'GREEN')); sys.exit(1 if fail or not parts else 0)
