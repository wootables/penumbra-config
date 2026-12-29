# =============================================================================
# bigtab - a big table in the themes that pin a picture to the window, 2026-12-08: what it costs and how it looks
#   py -3 run.py [--app DIR] [--part P,P] [--only CHECK,CHECK] [--mutants | --mutant NAME,NAME] [--shots DIR] [--keep]
# WHY. Chalkboard (the board's light and the faded lessons) and Amber Terminal (the scanlines) draw their picture in every cell of a
# table, fixed to the window (background-attachment: fixed). Chrome goes through every such box each time anything asks the page for a
# size: 0.4 ms a question on 14,000 cells, and a page that asks 60,000 times stands still for 22 seconds. The body now says how big the
# table on screen is (main.js, _pnbBigTable), in every theme, and css\main.css pins less in these two:
#   pnb-big-table    over 3,000 cells. Chalkboard: the rows carry the picture, not their cells (the same pixels). Amber Terminal: the lines
#                    scroll with the rows.
#   pnb-long-table   and over 2,000 boxes even so: very many rows, very many groups, any pivot over 3,000 cells. Chalkboard's rows are plain.
# The suite holds both sides: the count is right whatever a reader does to the table, and nothing looks different that should not.
#   numbers  N-<view>  which class a view has, and how many boxes are pinned, in both themes: all the cells of a small table, as ever; never
#                      more than 2,000 in a big one. N-below / N-above and N-most / N-more stand right at the two limits.
#   themes   T-pins    in EVERY theme of the registry a table of 760 x 20 has at most 2,000 pinned boxes (a new theme that pins a picture
#                      to the cells has to follow the class too). T-same: in all but these two the class changes no pixel.
#   looks    L-<view>  Chalkboard, the same page with its class and with the class taken off, pixel for pixel: at rest, scrolled down, under the
#                      mouse, scrolled sideways, at the end; letters in grey. L-fills: cells with a fill of their own, a frozen one too.
#                      L-inside: tables inside cells.
#                      L-nowater: Watermark off. L-print: on paper. L-pasted: a pasted row keeps its wash under the mouse
#            L-gap     the gap of a pixel that Chrome can leave between two headings must not show as a divider
#            L-letters the same with ClearType letters, on tables of 7 columns (Chrome gives the letters up by itself where a row has more
#                      than 8 cells). A machine that draws no ClearType skips it and says so.
#            L-long    a table too long for the picture: plain rows, and the headings of groups keep their chalk rule
#            L-amber   Amber Terminal: the lines and the glow are there, and no pixel is more than 16 levels off (the lines move a little)
#   when     W-<what>  the class follows every way to change the table: Rows, pages, a filter, columns hidden, shown and frozen, Hide Empty
#                      Columns, groups opened and closed, the groups' own row limit, the List layout, a pivot and back, another theme
#   code     K-<where> nothing asks for a size while a big table is on screen without its class (that question is the dear one), and the
#                      count itself asks for none: at the load, at Rows, at Expand All, at a filter in a grouped view
#   cost     C-<theme> a size lookup with the class costs at most a fifth of one without it, on the same page (about a fiftieth, really)
# Edge headless, the real main.js on the links suite's harness (its server stubbed). Stages into %TEMP%\pnb_btb_* and removes it; writes
# nothing to the webroot. --app DIR: the app under test (default: live). --mutants undoes one part of it at a time; the checks named there
# must turn red. --shots DIR keeps both pictures of a look that differs. Six minutes; the mutants fifteen.
# =============================================================================
import collections, json, os, sys, time
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import ImageChops
from rig import APP, Rig

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
app, parts, only, one_mutant, shots = os.path.abspath(opt('--app', APP)), opt('--part'), opt('--only'), opt('--mutant'), opt('--shots')
all_mutants, keep = flag('--mutants'), flag('--keep')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))

CHALK, AMBER = 'theme-blueprint', 'theme-terminal'
STACKED, LIST = {'groupBy': 'V_STATUS', 'groupLayout': 'stacked', 'groupStartDepth': 3}, {'groupBy': 'V_STATUS', 'groupLayout': 'list'}
MANY = {'groupBy': 'V_NAME', 'groupLayout': 'stacked', 'groupStartDepth': 3}
PIVOT = lambda *rows_: {'pivot': {'v': 2, 'rows': list(rows_), 'cols': ['X_COL07'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': len(rows_)}}
MIDPIVOT = {'pivot': {'v': 2, 'rows': ['V_NAME'], 'cols': ['V_STATUS'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': 1}}
SMALLPIVOT = {'pivot': {'v': 2, 'rows': ['V_STATUS'], 'cols': ['V_DATE:month'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': 1}}
CHECKS = collections.OrderedDict()      # name: what it does with a Rig; it returns what is wrong ('' = nothing) and what it saw
def check(name):
    def add(fn): CHECKS[name] = fn; return fn
    return add
def page(rig, fn, **kw):
    """fn over a page; an error of the page's own scripts is what is wrong, whatever fn says"""
    p = rig.open(**kw)
    try:
        r = fn(p); e = p.js('LK.errors()')
        return ('page error: ' + '; '.join(e)[:300], '') if e else r
    finally: p.close()

# ---- numbers: the class, and what is pinned ------------------------------------------------------------------------------
# view: (the page, its class, the cells of a row that are frozen)
VIEWS = collections.OrderedDict([
    ('small', (dict(n=60, cols=10), '-', 0)),
    ('below', (dict(n=148, cols=19), '-', 0)),                                  # 148 rows, a heading and a total x 20 = 3,000 cells
    ('above', (dict(n=149, cols=19), 'big', 0)),
    ('page', (dict(n=410, cols=19, rows_sel='200'), 'big', 0)),
    ('whole', (dict(n=760, cols=19), 'big', 0)),
    ('frozen', (dict(n=760, cols=19, state={'frozenCols': 1}), 'big', 1)),
    ('frozen2', (dict(n=760, cols=19, state={'frozenCols': 2}), 'big+long', 0)),  # 40 + 760 x 3 = 2,320 boxes
    ('most', (dict(n=1986, cols=6), 'big', 0)),                                 # 1,986 rows and 2 x 7 = 2,000 boxes
    ('more', (dict(n=1987, cols=6), 'big+long', 0)),
    ('inside', (dict(n=410, cols=10, inside=9), 'big', 0)),                     # a small table in each row: 22 + 410 boxes, 410 x 2 of theirs, and 52 headings of 2
    ('stacked', (dict(n=760, cols=19, state=STACKED), 'big', 0)),
    ('manygroups', (dict(n=760, cols=19, state=MANY), 'big+long', 0)),
    ('list', (dict(n=760, cols=19, state=LIST), 'big', 0)),
    ('smallpivot', (dict(n=760, cols=8, state=SMALLPIVOT), '-', 0)),
    ('midpivot', (dict(n=760, cols=8, state=MIDPIVOT), 'big+long', 0)),         # (2026-12-28, faultfix4) small enough to come to an end when nothing is counted
    ('bigpivot', (dict(n=760, cols=8, state=PIVOT('V_STATUS', 'V_NAME')), 'big+long', 0)),
])
def number(kw, cls, frozen):
    def fn(p):
        bad, saw = [], []
        for theme in (CHALK, AMBER):
            p.js("BT.look('%s')" % theme); o = p.js('BT.pins()')
            saw.append('%s: %d cells in %d rows, pinned %d in the table' % (theme[6:], o['cells'], o['rows'], o['tablePins']))
            if o['cls'] != cls: bad.append('the class is %s, not %s' % (o['cls'], cls))
            if (o['boxes'] > 3000) != (cls != '-'): bad.append('%d cells on screen: the view is not what this check is about' % o['boxes'])
            if cls == '-': want = {'cellPins': o['cells'], 'cellPics': o['cells'], 'rowPins': 0}
            elif theme == AMBER: want = {'cellPins': 0, 'cellPics': o['cells'], 'rowPins': 0}
            elif cls == 'big': want = {'cellPins': frozen * o['rows'], 'cellPics': frozen * o['rows'], 'rowPins': o['rows']}
            else: want = {'cellPins': 0, 'cellPics': 0, 'rowPins': 0}
            bad += ['%s: %s %d, not %d' % (theme[6:], k, o[k], v) for k, v in want.items() if o[k] != v]
            if cls != '-' and o['pagePins'] > (2010 if cls == 'big' else 50): bad.append('%s: %d boxes pinned' % (theme[6:], o['pagePins']))      # 10: the page's own, and the light behind the headings; 50: the flat table's one heading and total, too
        return '; '.join(bad), '; '.join(saw)
    return lambda rig: page(rig, fn, **kw)
for k, v in VIEWS.items(): CHECKS['N-' + k] = number(*v)

# ---- themes --------------------------------------------------------------------------------------------------------------
def diff(a, b):
    """(pixels that differ, the largest difference of a channel, where)"""
    d = ImageChops.difference(a, b); h = d.convert('L').histogram(); box = d.getbbox()
    return (sum(h) - h[0] or (1 if box else 0), max(e[1] for e in d.getextrema()), box)
def pair(p, big=True, lng=False):
    """two pictures of one moment: the page as it is, and the same page without the class"""
    for _ in range(6):
        a = p.shot(); p.js('(BT.put(false), LK.sleep(60))'); b = p.shot(); p.js('(BT.put(%s, %s), LK.sleep(60))' % (json.dumps(big), json.dumps(lng)))
        if not diff(a, p.shot())[0]: return a, b        # nothing else on the page has changed meanwhile
        p.js('LK.sleep(500)')
    raise RuntimeError('the page does not come to rest')
def keep_shots(name, a, b):
    if shots:
        os.makedirs(shots, exist_ok=True); a.save(os.path.join(shots, name + '_with.png')); b.save(os.path.join(shots, name + '_without.png'))
        ImageChops.difference(a, b).point(lambda v: min(255, v * 12)).save(os.path.join(shots, name + '_diff.png'))
def themes(p): return p.js('window.PENUMBRA_THEME_IDS')

@check('T-pins')
def t_pins(rig):
    def fn(p):
        ids, top = themes(p), []
        for t in ids: p.js("BT.look('%s')" % t); o = p.js('BT.pins()'); top.append((o['tablePins'], t)); cells = o['cells']
        bad = ['%s pins %d' % (t[6:], n) for n, t in top if n > 2000]
        return '; '.join(bad) or ('' if len(ids) > 20 and cells > 15000 else 'only %d themes, %d cells' % (len(ids), cells)), '%d themes; the most: %s' % (len(ids), ', '.join('%s %d' % (t[6:], n) for n, t in sorted(top, reverse=True)[:3]))
    return page(rig, fn, n=760, cols=19)

@check('T-same')
def t_same(rig):
    def fn(p):
        bad, n = [], 0
        for t in themes(p):
            if t in (CHALK, AMBER): continue
            p.js("BT.look('%s')" % t); p.js('LK.sleep(250)'); a, b = pair(p); d = diff(a, b); n += 1
            # a few pixels by one level are the browser drawing a picture anew: a class nobody styles moves one of Forest's bamboo
            # by one level too (2026-12-09, on the build before bigtab as well)
            if d[0] and not (d[0] <= 4 and d[1] <= 1): bad.append('%s: %d pixels, up to %d' % (t[6:], d[0], d[1])); keep_shots('same_' + t[6:], a, b)
        return '; '.join(bad) or ('' if p.js('BT.cls()') == 'big' and n > 15 else 'the class is %s, %d themes' % (p.js('BT.cls()'), n)), '%d themes' % n
    return page(rig, fn, n=410, cols=19, rows_sel='200')

# ---- looks ---------------------------------------------------------------------------------------------------------------
STEPS = [('at rest', 'BT.scroll(0, 0)'), ('down', 'BT.scroll(1800)'), ('under the mouse', None), ('sideways', 'BT.scroll(null, 420)'), ('under the mouse again', None), ('the end', 'BT.scroll(1e7)')]
def look(name, most=1, setup=None, steps=STEPS, cleartype=False, **kw):
    """Chalkboard with the class and without it, step by step; most: so many levels may differ"""
    def fn(p):
        if setup: setup(p)
        if p.js('BT.cls()') != 'big': return 'the class is %s, not big' % p.js('BT.cls()'), ''
        bad, worst = [], 0
        for words, js in steps:
            if js and js[0] == '@': p.point(*p.js('BT.over(%s)' % json.dumps(js[1:])))
            elif js: p.point(5, 5); p.js('(%s, LK.sleep(400))' % js)
            else: p.point(*p.js('BT.mid()'))
            a, b = pair(p); d = diff(a, b); worst = max(worst, d[1])
            if d[1] > most: bad.append('%s: %d pixels differ, by up to %d, in %s' % (words, d[0], d[1], d[2])); keep_shots('%s_%s' % (name, words.replace(' ', '_')), a, b)
        return '; '.join(bad), '%d steps, the same%s' % (len(steps), '' if not worst else ' up to %d of 255 levels' % worst)
    return lambda rig: page(rig, fn, cleartype=cleartype, **kw)
FILL = "c.style.backgroundColor = ['#3a5a40', '#7f4f24', '#1d3557'][i % 3];"
GLASS = "c.style.backgroundColor = 'rgba(255, 120, 60, ' + (0.15 + (i % 5) * 0.1) + ')';"
def fill(how, *cols): return lambda p: [p.js('BT.cells(%d, function (c, i) { %s })' % (c, how)) for c in cols]
CHECKS['L-flat'] = look('flat', n=410, cols=19, rows_sel='200')
CHECKS['L-frozen'] = look('frozen', n=410, cols=19, state={'frozenCols': 2})
CHECKS['L-stacked'] = look('stacked', n=760, cols=19, state=STACKED)
CHECKS['L-list'] = look('list', n=760, cols=19, state=LIST)
CHECKS['L-fills'] = look('fills', setup=fill(FILL, 2, 4), steps=STEPS[:3], n=410, cols=19, state={'frozenCols': 2})
CHECKS['L-inside'] = look('inside', steps=STEPS[:3] + [('on a cell inside', '@#resultsTable td td')], n=410, cols=10, inside=9)
CHECKS['L-nowater'] = look('nowater', setup=lambda p: p.js("document.body.classList.add('pnb-no-watermark')"), steps=STEPS[:3], n=410, cols=19, rows_sel='200')
def paper(p): fill(GLASS, 4)(p); p.call('Emulation.setEmulatedMedia', {'media': 'print'}); p.js('LK.sleep(500)')
CHECKS['L-print'] = look('print', setup=paper, steps=STEPS[:1], n=410, cols=19, rows_sel='200')

@check('L-gap')
def l_gap(rig):
    def fn(p):      # every heading loses 3 pixels at its right edge, and what is behind it shows
        if p.js('BT.cls()') != 'big': return 'the class is %s' % p.js('BT.cls()'), ''
        p.js("(BT.style('#resultsTable > thead th { clip-path: inset(0 3px 0 0); }'), LK.sleep(300))"); a, b = pair(p); d = ImageChops.difference(a, b); mids = []
        for x, y0, y1 in p.js("[].map.call(document.querySelectorAll('#resultsTable > thead th'), function (t) { var r = t.getBoundingClientRect(); return [r.right - 2, r.top + 2, r.bottom - 2].map(Math.round); })"):
            if x < a.size[0] - 4: v = sorted(max(d.getpixel((x, y))) for y in range(y0, y1)); mids.append(v[len(v) // 2])
        # at most 8 levels: what is left depends on where the gaps fall over the picture (4 on the links harness of 2026-12-08, 6 on that
        # of the 9th); with nothing behind the headings 12 to 26 (mutant gap)
        if max(mids) > 8: keep_shots('gap', a, b)
        return '' if len(mids) > 8 and max(mids) <= 8 else 'a gap between two headings is off by %s levels' % mids, 'the same within %d of 255 levels in %d gaps (a faded lesson aside)' % (max(mids), len(mids))
    return page(rig, fn, n=410, cols=12)

@check('L-pasted')
def l_pasted(rig):
    def fn(p):
        p.js("document.querySelectorAll('#resultsTable > tbody > tr').forEach(function (r) { r.classList.add('pnb-scratch-row'); })")
        ask = "(function () { var r = document.querySelector('#resultsTable > tbody > tr:hover'); return r ? getComputedStyle(r.cells[3]).backgroundImage : 'no row under the mouse'; })()"
        p.point(*p.js('BT.mid()')); s = p.js(ask)
        return '' if 'rgba(240, 180, 0' in s and 'radial' not in s else 'under the mouse: ' + s[:160], 'the wash stays'
    return page(rig, fn, n=410, cols=19, rows_sel='200')

def pixels(im):
    """the pixels one after the other: of an RGB picture threes, of a grey one numbers"""
    b = im.tobytes(); return list(b) if im.mode == 'L' else list(zip(b[::3], b[1::3], b[2::3]))
def fringes(im, box):
    """the share of the letters' edges that has a colour: ClearType's"""
    px = pixels(im.crop(box)); g, top = collections.Counter(px).most_common(1)[0][0], max(px, key=sum); n = f = 0
    for q in px:
        cov = [(q[i] - g[i]) / float(max(top[i] - g[i], 1)) for i in range(3)]
        if max(cov) > 0.15 and min(cov) < 0.9: n += 1; f += max(cov) - min(cov) > 0.12
    return f / float(max(n, 1))
@check('L-letters')
def l_letters(rig):
    saw = []
    def ct(p): p.js('BT.put(false)'); saw.append(fringes(p.shot(), (60, 420, 900, 760))); p.js('BT.put(true)')
    bad = []
    for name, most, kw in (('flat', 1, dict(n=700, cols=6)), ('list', 1, dict(n=2800, cols=6, state=LIST)), ('stacked', 1, dict(n=700, cols=6, state=STACKED)), ('frozen', 2, dict(n=700, cols=6, state={'frozenCols': 1}))):
        b, _ = look('letters_' + name, most, ct, STEPS[:3], True, **kw)(rig)
        if saw and saw[0] < 0.3: return '', 'SKIPPED: this machine draws no ClearType letters'
        if b: bad.append('%s: %s' % (name, b))
    return ' | '.join(bad), 'flat, List, Stacked and with a frozen column'

@check('L-long')
def l_long(rig):
    def rule(p):      # the brightest line at the foot of a heading: its chalk rule
        y0, y1, x0, x1 = p.js("(function () { var r = document.querySelector('#groupedResultsContainer .group-content > table > thead th:nth-child(3)').getBoundingClientRect(); return [r.bottom - 8, r.bottom, r.left + 2, r.right - 2].map(Math.round); })()")
        im = p.shot().crop((x0, y0, x1, y1)).convert('L'); w, h = im.size; px = pixels(im)
        return max(sum(px[y * w:(y + 1) * w]) / w for y in range(h)) - min(sum(px[y * w:(y + 1) * w]) / w for y in range(h))
    def fn(p):
        if p.js('BT.cls()') != 'big+long': return 'the class is %s' % p.js('BT.cls()'), ''
        o = p.js('BT.pins()'); a = rule(p); p.js('(BT.put(false), LK.sleep(80))'); b = rule(p)
        bad = [] if not (o['cellPics'] or o['rowPins']) else ['the rows are not plain: %s' % o]
        if not b > 20: bad.append('no chalk rule without the class either (%d levels)' % b)
        elif a < 0.7 * b: bad.append('the chalk rule under a heading stands out by %d levels, not %d' % (a, b))
        return '; '.join(bad), 'plain rows; the chalk rule under a heading stands out by %d levels (%d without the class)' % (a, b)
    return page(rig, fn, n=760, cols=19, state=MANY)

@check('L-amber')
def l_amber(rig):
    def fn(p):
        bad, worst = [], 0; o = p.js('BT.pins()')
        if o['cls'] != 'big' or o['cellPics'] != o['cells'] or o['tablePins']: bad.append('the lines: %s' % json.dumps(o))
        if p.js("getComputedStyle(document.querySelector('#resultsTable > tbody td:nth-child(3)')).textShadow") == 'none': bad.append('no glow')
        for words, js in STEPS[:3]:
            if js: p.point(5, 5); p.js('(%s, LK.sleep(400))' % js)
            else: p.point(*p.js('BT.mid()'))
            a, b = pair(p); d = diff(a, b); worst = max(worst, d[1])
            if d[1] > 16: bad.append('%s: up to %d levels, in %s' % (words, d[1], d[2])); keep_shots('amber_' + words.replace(' ', '_'), a, b)
        return '; '.join(bad), 'the lines and the glow are there; the lines off by at most %d of 255 levels' % worst
    return page(rig, fn, n=410, cols=19, rows_sel='200', theme=AMBER)

# ---- when: what a reader does ---------------------------------------------------------------------------------------------
R, FLT = "BT.rows('%s')", "LK.filter('%s')"
# what: (the page, its class at first, [(words, what is done, the class then)]); '!' = the class right after the click, not once all is still
WHEN = collections.OrderedDict([
    ('rows', (dict(n=410, cols=19, rows_sel='200'), 'big', [
        ('Rows 100', R % '100', '-'), ('Rows 200', R % '200', 'big'), ('the last page, 10 rows', "BT.page('last')", '-'), ('the first page', "BT.page('first')", 'big'),
        ('a filter that leaves 102 rows', FLT % 'V_STATUS=Closed', '-'), ('no filter', FLT % '', 'big'), ('Rows All', R % 'all', 'big')])),
    ('none', (dict(n=410, cols=19, rows_sel='100'), '-', [
        ('Rows None', R % 'none', '-'), ('a filter that leaves 308 rows', FLT % 'V_STATUS!=Closed', 'big'), ('one that leaves 102', FLT % 'V_STATUS=Closed', '-')])),
    ('columns', (dict(n=410, cols=19, rows_sel='200'), 'big', [('10 of 19 columns hidden', 'BT.cols(9)', '-'), ('all shown', 'BT.cols(19)', 'big')])),
    ('empty', (dict(n=200, cols=19, empty=range(8, 19)), 'big', [('11 empty columns hidden', 'BT.empty(true)', '-'), ('shown again', 'BT.empty(false)', 'big')])),
    ('freeze', (dict(n=760, cols=19), 'big', [('1 column frozen', 'BT.freeze(1)', 'big'), ('2 frozen', 'BT.freeze(2)', 'big+long'), ('none', 'BT.freeze(0)', 'big')])),
    ('groups', (dict(n=760, cols=19, state={'groupBy': 'V_STATUS', 'groupLayout': 'stacked'}), '-', [
        ('a group opened', '!BT.group(0)', 'big'), ('closed', 'BT.group(0)', '-'), ('Expand All', "BT.click('expandAllGroups')", 'big'), ('a filter that leaves 40 rows', FLT % 'V_ID<100041', '-'),
        ('no filter', FLT % '', 'big'), ('Collapse All', "BT.click('collapseAllGroups')", '-'), ('no grouping', "BT.click('removeGroupingLink')", 'big')])),
    ('limit', (dict(n=760, cols=19, rows_sel='100', state={'groupBy': 'V_STATUS', 'groupLayout': 'stacked'}), '-', [
        ('a group opened: 100 of its 190 rows', 'BT.group(0)', '-'), ('Show all 190', 'BT.showAll()', 'big'), ('Rows 200', R % '200', 'big'), ('Rows 100', R % '100', '-'),
        ('Rows per group 200', "BT.perGroup('200')", 'big'), ('Rows per group 100', "BT.perGroup('100')", '-'), ('Rows All', R % 'all', 'big')])),
    # a snapshot comparison's Rows per group is its own (linkfix3): Rows on the table does not change, so no pass of the table's counts
    ('compare', (dict(n=760, cols=19, rows_sel='100', state={'groupBy': 'V_STATUS', 'groupLayout': 'stacked'}), '-', [
        ('a group opened: 100 of its 190 rows', 'BT.group(0)', '-'), ('the page is a comparison', "document.body.classList.add('snapshot-comparison-active')", '-'),
        ("the comparison's Rows per group All", "BT.perGroup('all')", 'big'), ("its Rows per group 100", "BT.perGroup('100')", '-')])),
    ('list', (dict(n=410, cols=19, state={'groupBy': 'V_LINK', 'groupLayout': 'list'}), '-', [      # 11 rows in the first group, 399 in the second
        ('the big group', 'BT.pick(1)', 'big'), ('the small one', 'BT.pick(0)', '-')])),
    ('pivot', (dict(n=760, cols=19, rows_sel='200', state=SMALLPIVOT), '-', [('back to the table', "BT.click('exitPivotModeBtn')", 'big')])),
])
def when(kw, first, steps):
    def fn(p):
        bad, saw = [], []
        def right(words, want, got=None):
            o = p.js('BT.pins()'); got = got or o['cls']; saw.append('%s %s' % (words, got))
            if got != want: bad.append('%s: the class is %s, not %s' % (words, got, want))
            if (o['boxes'] > 3000) != (want != '-'): bad.append('%s: %d cells on screen, not what this check is about' % (words, o['boxes']))
            if o['cls'] != '-' and o['tablePins'] > 2001: bad.append('%s: %d boxes pinned' % (words, o['tablePins']))
        right('at first', first)
        for words, js, want in steps:
            got = p.js(js.lstrip('!')); p.js('(async () => { await LK.sleep(500); return LK.settled(); })()')
            right(words, want, got if js[0] == '!' else None)
        return '; '.join(bad), ', '.join(saw)
    return lambda rig: page(rig, fn, **kw)
for k, v in WHEN.items(): CHECKS['W-' + k] = when(*v)

@check('W-theme')
def w_theme(rig):
    def fn(p):
        bad, saw = [], []
        for t in (CHALK, AMBER):      # the app's own list of themes: nothing is counted again, so the class has to be there before
            p.js("BT.theme('%s')" % t); o = p.js('BT.pins()'); now = p.js('LK.state().theme'); saw.append('%s %d pinned' % (t[6:], o['tablePins']))
            if now != t or o['cls'] != 'big' or o['tablePins'] > 2000: bad.append('%s: the page is in %s, %s, %d pinned' % (t[6:], now, o['cls'], o['tablePins']))
            p.js('(async () => { await LK.sleep(300); return LK.settled(); })()')
        return '; '.join(bad), ', '.join(saw)
    return page(rig, fn, n=410, cols=19, rows_sel='200', theme='theme-default')

# ---- code: the class is there before the first question, and the count asks none -----------------------------------------
def ask(kw, js):
    def fn(p):
        if js: p.js('BT.watch(3300)'); p.js(js); p.js('(async () => { await LK.sleep(700); return LK.settled(); })()')
        o = p.js('BT.seen()'); bad = ['asked too early: ' + x for x in o['late'][:2]] + ['the count asks: ' + x for x in o['own'][:2]]
        if p.js('BT.cls()') != 'big' or o['n'] < 3: bad.append('the class is %s, %d sizes asked for' % (p.js('BT.cls()'), o['n']))
        return ' | '.join(bad), '%d sizes asked for' % o['n']
    return lambda rig: page(rig, fn, watch=0 if js else 4400, **kw)      # at the load the app first shows 200 rows, 4,000 cells here, and asks some fifty times: let be
CHECKS['K-load'] = ask(dict(n=760, cols=19), None)
CHECKS['K-rows'] = ask(dict(n=410, cols=19, rows_sel='100'), R % '200')
CHECKS['K-freeze'] = ask(dict(n=410, cols=19, rows_sel='200'), 'BT.freeze(1)')
CHECKS['K-groupload'] = ask(dict(n=760, cols=19, state=STACKED), None)
CHECKS['K-expand'] = ask(dict(n=760, cols=19, state={'groupBy': 'V_STATUS', 'groupLayout': 'stacked'}), "BT.click('expandAllGroups')")

# ---- cost ----------------------------------------------------------------------------------------------------------------
def cost(theme):
    def fn(p):
        if p.js('BT.cls()') != 'big': return 'the class is %s' % p.js('BT.cls()'), ''
        a = p.js('BT.cost(400)'); p.js('(BT.put(false), LK.sleep(80))'); b = p.js('BT.cost(400)')
        return '' if a * 5 <= b else 'no cheaper', '%.1f microseconds a lookup, %.0f without the class' % (a, b)
    return lambda rig: page(rig, fn, n=760, cols=19, theme=theme)
CHECKS['C-chalkboard'], CHECKS['C-amber'] = cost(CHALK), cost(AMBER)

# ---- mutants: one part undone at a time ----------------------------------------------------------------------------------
from mutants import MUTANTS
res = []
def run(rig, names):
    del res[:]
    for n in names:
        t = time.time()
        try: bad, saw = CHECKS[n](rig)
        except Exception as e: bad, saw = 'page error: ' + str(e)[:400], ''
        res.append((n, bad)); print('  %s  %-14s %s  [%.0f s]' % ('FAIL' if bad else 'PASS', n, bad or saw, time.time() - t), flush=True)
PARTS = {'numbers': 'N-', 'themes': 'T-', 'looks': 'L-', 'when': 'W-', 'code': 'K-', 'cost': 'C-'}
names = list(CHECKS)
if parts: names = [n for n in names if n[:2] in [PARTS[x] for x in parts.split(',')]]
if only: names = only.split(',')
if [n for n in names if n not in CHECKS]: raise SystemExit('the checks are: ' + ' '.join(CHECKS))
t0, rc = time.time(), 1
with Rig(app, keep) as rig:
    print('under test: %s' % app, flush=True)
    if all_mutants or one_mutant:
        src = {f: rig.read(d + '/' + f) for d, f in (('js', 'main.js'), ('css', 'main.css'))}; good = missed = 0; todo = []
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            f, old, new, must = MUTANTS[m]; eol = '\r\n' if f == 'main.js' else '\n'; old, new = old.replace('\n', eol), new.replace('\n', eol)
            if src[f].count(old) != 1: raise SystemExit('mutant %s: its text is there x%d: %r' % (m, src[f].count(old), old[:100]))
            todo.append((m, f, src[f].replace(old, new), must))
        for m, f, broken, must in todo:
            print('mutant %s' % m, flush=True); rig.put(f, broken); run(rig, must); rig.put(f, src[f])
            ok = all(bad and not bad.startswith('page error') for n, bad in res)
            good += ok; missed += not ok; print('  %s' % ('caught' if ok else 'MISSED'), flush=True)
        print('SUMMARY mutants caught=%d missed=%d (%.0f s)' % (good, missed, time.time() - t0)); rc = 1 if missed else 0
    else:
        run(rig, names); red = [n for n, bad in res if bad]
        print('TOTAL pass=%d fail=%d (%.0f s)%s' % (len(res) - len(red), len(red), time.time() - t0, '  ' + ' '.join(red) if red else '')); rc = 1 if red else 0
print('RESULT: %s' % ('RED' if rc else 'GREEN'))
sys.exit(rc)
