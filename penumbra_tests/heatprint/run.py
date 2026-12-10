# =============================================================================
# heatprint - a dark theme's heatmap on paper, 2026-12-09 (heatprint)
#   py -3 run.py [--app DIR] [--only CHECK,CHECK] [--mutants | --mutant NAME,NAME] [--shots DIR] [--keep]
# WHY. Print turns a dark theme's page white and its text black, but a heat fill (Shading > Color scale, heatmap()) is data and
# prints as it is. A dark theme's ramp runs up from its own dark surface, and the heat writes no text colour where the theme's
# light text reads: the low end printed black on near-black, 1.1:1 in Midnight, under 1.5:1 in all 13 dark themes. The user chose
# the paper look (2026-12-09): on paper a dark theme's ramp runs from white to the theme's colour deepened (Oklab L 0.6 at most,
# chroma cut only as far as sRGB needs), mono from white to #111; the ink black, or white where black does not read at 4.5:1.
# main.js writes each fill's paper twin beside it (--pnb-paper, --pnb-paper-ink); main.css's print block paints them.
# Checks (the ramps are worked out HERE, in Python, from the theme's three colours; a cell's place on its ramp is read back from its
# screen fill, so a check holds whatever curve, range or domain drew it):
#   P-<theme>   every dark theme: a flat table with Shading on an amount (brand ramp) and on -100..100 (diverging), in PRINT media:
#               each filled cell prints the paper ramp at its own place (4 per channel), its number in the ink at 4.5:1 or better,
#               its colours forced onto paper; on screen its fill sits on the screen ramp, as before
#   K-<theme>   every light theme: no twin written; each filled cell prints its screen fill, and its text as it would before
#   M-<theme>   five dark themes: the colorizer's paper output for every ramp (brand warm cool diverging mono) over 0..1 is the paper
#               ramp worked out here (2 per channel), its ink as here; text=keep: no ink; a data bar: no twin. M-light: none at all
#   G-grouped   a grouped table (Midnight) as P.   G-row: heatmap(row, V_AMOUNT) - the row prints its paper colour, its cells the ink
#   G-pivot     a pivot, its value shaded (Midnight): its cells and its Grand Total row's own shading as P; the Grand Total column
#               (no shading) keeps its #eee band and black text
#   W-format    format(cell) 'color' over the shading (Midnight): where it shows, it prints (no ink over it); the fill is the paper one
#   W-pvformat  the same in a pivot.  W-pvfill: a pivot format() fill over the heat prints itself, no twin left under it
#   W-hlfill    a highlight with a fill over the shading: its fill prints, no twin.  W-hlcolor: one with a colour: it prints, on paper
#   S-flat      a theme switch, Midnight -> Default: no twin left, Default's fills print as they show; back to Midnight: as P
#   S-pivot     the same in a pivot (the recolour).  S-pvformat: Midnight -> Matrix under a format() colour: no ink over it
#   S-clear     Shading taken off a column: no twin left on its cells (they print white)
#   D-<theme>   Midnight and Amber Terminal: Chrome's own PDF (background graphics off), its filled shapes replayed in order: no screen
#               fill reaches paper, the paper fills do
# Edge headless, the real main.js on the links suite's harness (its server stubbed). Stages into %TEMP%\pnb_hpr_* and removes it;
# writes nothing to the webroot. --app DIR: the app under test (default: live). --mutants undoes one part of the fix at a time (main.js
# or main.css): the checks named there must turn red. --shots DIR: a picture of each P / K table on paper. About four minutes.
# =============================================================================
import base64, collections, json, math, os, re, sys, time
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from rig import APP, Rig, rows as rig_rows

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
app, only, one_mutant, shots = os.path.abspath(opt('--app', APP)), opt('--only'), opt('--mutant'), opt('--shots')
all_mutants, keep = flag('--mutants'), flag('--keep')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))

# ------------------------------------------------------------------------------------------------ the ramps, worked out here
def srgb_lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def lin_srgb(c):
    v = c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return max(0, min(255, math.floor(v * 255 + 0.5)))
def cbrt(x): return math.copysign(abs(x) ** (1 / 3.0), x)
def lab(rgb):
    r, g, b = (srgb_lin(v) for v in rgb[:3])
    l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]
def lab_lin(L):
    l_ = L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2]
    m_ = L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2]
    s_ = L[0] - 0.0894841775 * L[1] - 1.2914855480 * L[2]
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
def lab_rgb(L): return tuple(lin_srgb(c) for c in lab_lin(L))
def rot(rgb, deg):
    L, r = lab(rgb), deg * math.pi / 180
    return lab_rgb([L[0], L[1] * math.cos(r) - L[2] * math.sin(r), L[1] * math.sin(r) + L[2] * math.cos(r)])
PAPER_L = 0.6
def deepen(rgb):
    L = lab(rgb)
    if L[0] <= PAPER_L: return tuple(rgb)
    for i in range(50, -1, -1):
        tg = [PAPER_L, L[1] * i / 50.0, L[2] * i / 50.0]
        if all(-1e-9 <= c <= 1 + 1e-9 for c in lab_lin(tg)): return lab_rgb(tg)
    return lab_rgb([PAPER_L, 0, 0])
def sample(ramp, t):
    if t <= ramp[0][0]: return tuple(ramp[0][1])
    for i in range(1, len(ramp)):
        if t <= ramp[i][0]:
            (t0, c0), (t1, c1) = ramp[i - 1], ramp[i]
            k = 0 if t1 - t0 <= 0 else (t - t0) / (t1 - t0)
            a, b = lab(c0), lab(c1)
            return lab_rgb([x + (y - x) * k for x, y in zip(a, b)])
    return tuple(ramp[-1][1])
WHITE, BLACK, NEARBLACK = (255, 255, 255), (0, 0, 0), (17, 17, 17)
def paper_ramp(name, P):
    if name == 'mono': return [(0, WHITE), (1, NEARBLACK)]
    if name == 'diverging': return [(0, deepen(rot(P, 180))), (0.5, WHITE), (1, deepen(P))]
    if name == 'warm': return [(0, WHITE), (1, deepen(rot(P, 35)))]
    if name == 'cool': return [(0, WHITE), (1, deepen(rot(P, -35)))]
    return [(0, WHITE), (1, deepen(P))]
def lum(c):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(v) for v in c[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)
def ink(bg):
    """the paper ink: black, or white where black does not read at 4.5:1 (and reads better)"""
    if contrast(bg, BLACK) >= 4.5: return BLACK
    return WHITE if contrast(bg, WHITE) >= contrast(bg, BLACK) else BLACK
def rgb(s):
    s = str(s).strip()
    if s.startswith('#'): return tuple(int(s[k:k + 2], 16) for k in (1, 3, 5))
    return tuple(int(round(float(v))) for v in re.findall(r'[\d.]+', s)[:3])
def near(a, b, tol): return max(abs(x - y) for x, y in zip(a, b)) <= tol
def lerp(c0, c1, u):
    a, b = lab(c0), lab(c1)
    return lab_rgb([x + (y - x) * u for x, y in zip(a, b)])
def placed(F, th):
    """a screen fill's place on the theme's screen ramps (brand: surface -> primary; diverging's low wing: the primary's complement
       -> surface), and that place on the paper ramps: (paper colour, how far F is off the screen ramp in Oklab)"""
    S, P = th['s'], th['p']
    C = rot(P, 180)
    f, best = lab(F), None
    for a0, a1, p0, p1 in ((S, P, WHITE, deepen(P)), (C, S, deepen(C), WHITE)):
        a, b = lab(a0), lab(a1)
        d = [y - x for x, y in zip(a, b)]; dd = sum(x * x for x in d)
        u = 0 if dd == 0 else max(0.0, min(1.0, sum((fx - ax) * dx for fx, ax, dx in zip(f, a, d)) / dd))
        r = math.sqrt(sum((fx - ax - u * dx) ** 2 for fx, ax, dx in zip(f, a, d)))
        if best is None or r < best[1]: best = (lerp(p0, p1, u), r)
    return best

# ------------------------------------------------------------------------------------------------ the pages
THEME_ROWS = re.findall(r"'id' => '(theme-[\w-]+)'[^\n]*?'isDark' => (true|false)", open(os.path.join(app, 'themes_config.php'), encoding='utf-8').read())
DARK = [t for t, d in THEME_ROWS if d == 'true']
LIGHT = [t for t, d in THEME_ROWS if d == 'false']
MIDNIGHT, MATRIX, AMBER = 'theme-midnight', 'theme-matrix', 'theme-terminal'
N = 13
DATA = rig_rows(N, 8)
for _i, _r in enumerate(DATA):            # an amount from 0 up (brand ramp) and -100..100 (diverging), every step of each
    _r['V_AMOUNT'] = round(250000.0 * _i / (N - 1), 2)
    _r['X_COL06'] = round(-100 + 200.0 * _i / (N - 1), 1)
COLS = ['V_AMOUNT', 'X_COL06']
SHADE = 'shade=V_AMOUNT%7Cscale,X_COL06%7Cscale'
VIS = {'visibleColumns': ['#', 1, 2, 6]}
PVDATA = rig_rows(200, 8)
for _i, _r in enumerate(PVDATA):          # every state in every month, the amounts apart
    _r['V_STATUS'] = ('Open', 'Closed', 'Pending', 'Archived')[_i % 4]
    _r['V_DATE'] = '2026-%02d-%02d' % ((_i // 4) % 12 + 1, 1 + _i % 27)
    _r['V_AMOUNT'] = ((_i % 4) + 1) * ((_i // 4) % 12 + 1) * 1000 + 0.5
PIVOT = {'pivot': {'v': 2, 'rows': ['V_STATUS'], 'cols': ['V_DATE:month'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': 1, 'aggShade': ['scale']}}
TABLE = {'flat': '#resultsTable', 'grouped': '#groupedResultsContainer .group-content table', 'pivot': '#pivotResultTable'}

HELP = r"""window.HP = {
  // the filled cells of those columns (every table the selector finds), as they are now: [row, column, style, fill, text, adjust]
  cells: function (sel, names) {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (tb) {
      var ths = tb.querySelectorAll('thead th'), m = {};
      for (var i = 0; i < ths.length; i++) { var n = ths[i].getAttribute('data-colname'); if (n) m[n.toUpperCase()] = i; }
      var rows = tb.tBodies[0] ? tb.tBodies[0].rows : [];
      for (var r = 0; r < rows.length; r++) names.forEach(function (n) {
        var c = rows[r].cells[m[n]]; if (!c) return;
        var st = c.getAttribute('style') || ''; if (st.indexOf('background-color') < 0) return;
        var cs = getComputedStyle(c);
        out.push({ r: r, n: n, st: st, bg: cs.backgroundColor, fg: cs.color, pca: cs.printColorAdjust || cs.webkitPrintColorAdjust || '', txt: (c.textContent || '').trim().slice(0, 16) });
      });
    });
    return out;
  },
  // a pivot's filled value cells (and its Grand Total row's: tfoot), and its Grand Total column's cells
  pv: function () {
    var t = document.querySelector('#pivotResultTable'), out = { body: [], gt: [] };
    if (!t) return out;
    Array.prototype.forEach.call(t.querySelectorAll('tbody td[style*="background-color"], tfoot td[style*="background-color"]'), function (c) {
      var cs = getComputedStyle(c);
      out.body.push({ st: c.getAttribute('style') || '', bg: cs.backgroundColor, fg: cs.color, pca: cs.printColorAdjust || '', txt: (c.textContent || '').trim().slice(0, 16), gt: c.classList.contains('pivot-grand-total') });
    });
    Array.prototype.forEach.call(t.querySelectorAll('td.pivot-grand-total'), function (c) {
      var cs = getComputedStyle(c);
      out.gt.push({ st: c.getAttribute('style') || '', bg: cs.backgroundColor, fg: cs.color, txt: (c.textContent || '').trim().slice(0, 16) });
    });
    return out;
  },
  // the rows heatmap(row) painted
  rows: function (sel) {
    var out = [];
    Array.prototype.forEach.call(document.querySelector(sel).tBodies[0].rows, function (tr) {
      var st = tr.getAttribute('style') || ''; if (st.indexOf('background-color') < 0) return;
      var cs = getComputedStyle(tr), cells = [];
      for (var j = 0; j < tr.cells.length; j++) { var c = tr.cells[j]; if (!c.getClientRects().length) continue; var cc = getComputedStyle(c); cells.push([cc.color, cc.backgroundColor, (c.textContent || '').trim().slice(0, 12)]); }
      out.push({ st: st, bg: cs.backgroundColor, fg: cs.color, cells: cells });
    });
    return out;
  },
  theme: function () {
    var H = PenumbraHeat;
    return { s: H.parseColor(H.themeVar('--bg-surface', '#ffffff')), p: H.parseColor(H.themeVar('--brand-primary', '#336699')),
             t: H.parseColor(H.themeVar('--text-main', '#222222')), dark: document.body.classList.contains('is-dark'), id: document.body.getAttribute('data-theme') };
  },
  // the colorizer itself over 0..1: each ramp's paper twin; text=keep; a data bar
  unit: function () {
    var H = PenumbraHeat, vals = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], out = {};
    ['brand', 'warm', 'cool', 'diverging', 'mono'].forEach(function (r) {
      var f = H.colorizer(H.domainFrom(vals, null, r === 'diverging' ? 0.5 : null), { ramp: r, text: 'auto' });
      out[r] = vals.map(function (v) { return typeof f.paper === 'function' ? f.paper(v) : null; });
    });
    var k = H.colorizer(H.domainFrom(vals), { ramp: 'brand', text: 'keep' });
    out.keep = vals.map(function (v) { return typeof k.paper === 'function' ? k.paper(v) : null; });
    var b = H.colorizer(H.domainFrom(vals), { mode: 'bar', ramp: 'brand' });
    out.bar = vals.map(function (v) { return typeof b.paper === 'function' ? b.paper(v) : ''; });
    return out;
  },
  sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
  theme_to: async function (id) {
    var sel = document.getElementById('spThemeSelector');
    if (!sel.querySelector('option[value="' + id + '"]')) { var o = document.createElement('option'); o.value = id; o.textContent = id; sel.appendChild(o); }
    jQuery(sel).val(id).trigger('change');
    for (var i = 0; i < 40 && document.body.getAttribute('data-theme') !== id; i++) await HP.sleep(100);
    await HP.sleep(900);
    return document.body.getAttribute('data-theme');
  }
}"""

rig_ref, CUR, NAME = [None], [''], [0]
def page(theme, view='flat', snippet=None, extra=None, qs=SHADE):
    """a page of that view in that theme, its helper loaded; the table's selector"""
    NAME[0] += 1; rig = rig_ref[0]; nm = 'p%d' % NAME[0]
    st = dict(VIS)
    if snippet: st['reportSnippet'] = snippet
    if extra: st.update(extra)
    if view == 'pivot': t = rig.open(nm, theme=theme, n=200, cols=8, state=dict(PIVOT, **(extra or {}), **({'reportSnippet': snippet} if snippet else {})), answer={'data': PVDATA})
    elif view == 'grouped': t = rig.open(nm, theme=theme, n=N, cols=8, qs=qs, state=dict(st, groupBy='V_STATUS'), answer={'data': DATA})
    else: t = rig.open(nm, theme=theme, n=N, cols=8, qs=qs, state=st, answer={'data': DATA})
    t.js(HELP)
    if view == 'grouped':
        t.js("(function () { var fx = jQuery.fx, was = fx.off; fx.off = true; document.querySelectorAll('#groupedResultsContainer .group-header').forEach(function (h) { h.click(); }); fx.off = was; return new Promise(function (r) { setTimeout(r, 900); }); })()")
    return t, TABLE[view]


def on_paper(t, expr):
    t.call('Emulation.setEmulatedMedia', {'media': 'print'})
    try: return t.js(expr)
    finally: t.call('Emulation.setEmulatedMedia', {'media': ''})


SHOT_N = [0]
def snap(t, sel):
    if not shots: return
    os.makedirs(shots, exist_ok=True); SHOT_N[0] += 1
    t.call('Emulation.setEmulatedMedia', {'media': 'print'})
    try:
        b = t.js("(function (s) { var e = document.querySelector(s); e.scrollIntoView({block: 'start'}); var r = e.getBoundingClientRect(); return {x: r.left, y: r.top, width: Math.min(r.width, innerWidth - r.left), height: Math.min(r.height, innerHeight - r.top)}; })(%s)" % json.dumps(sel))
        t.shot(os.path.join(shots, '%s_%d.png' % (CUR[0], SHOT_N[0])), b)
    finally: t.call('Emulation.setEmulatedMedia', {'media': ''})


def judge(scr, pr, th, wrong, tol=4):
    """each dark-theme cell on paper: the paper ramp at its own place, the ink, at least 4.5:1, its colours forced onto paper"""
    worst = 99
    for a, b in zip(scr, pr):
        want, off = placed(rgb(a['bg']), th)
        if off > 0.03: wrong.append('%s row %s: its screen fill %s is not on the theme\'s screen ramp (%.3f off)' % (a.get('n', ''), a.get('r', ''), a['bg'], off)); continue
        got, fg = rgb(b['bg']), rgb(b['fg'])
        if not near(got, want, tol): wrong.append('%s %s prints %s; want %s (the paper ramp)' % (a.get('n', 'cell'), a['txt'], got, want))
        elif fg != ink(got): wrong.append('%s %s prints its number in %s on %s; want %s' % (a.get('n', 'cell'), a['txt'], fg, got, ink(got)))
        worst = min(worst, contrast(got, fg))
        if b.get('pca', 'exact') != 'exact': wrong.append('%s %s: print-color-adjust %s' % (a.get('n', 'cell'), a['txt'], b['pca']))
    if worst < 4.5: wrong.append('a number prints at %.2f:1' % worst)
    return worst


CHECKS = collections.OrderedDict()
def check(name):
    def deco(f): CHECKS[name] = f; return f
    return deco


def dark_flat(theme, view='flat'):
    def f():
        t, sel = page(theme, view)
        try:
            th = t.js('HP.theme()')
            if not th['dark']: return 'the page is not dark (%s)' % th, ''
            q = 'HP.cells(%s, %s)' % (json.dumps(sel), json.dumps(COLS))
            scr, pr = t.js(q), on_paper(t, q)
            if len(scr) < (6 if view == 'grouped' else 20): return 'only %d filled cells' % len(scr), ''
            wrong = []
            for a in scr:
                if '--pnb-paper' in a['st'] and not th['dark']: wrong.append('a twin on a light theme')
            worst = judge(scr, pr, th, wrong)
            snap(t, sel)
            return '; '.join(wrong[:4]) + (' (+%d more)' % (len(wrong) - 4) if len(wrong) > 4 else ''), '%d cells, the lowest %.2f:1' % (len(pr), worst)
        finally: t.close()
    return f


for _th in DARK: check('P-' + _th[6:])(dark_flat(_th))


def light_flat(theme):
    def f():
        t, sel = page(theme)
        try:
            th = t.js('HP.theme()')
            if th['dark']: return 'the page is dark (%s)' % th, ''
            q = 'HP.cells(%s, %s)' % (json.dumps(sel), json.dumps(COLS))
            scr, pr = t.js(q), on_paper(t, q)
            if len(scr) < 20: return 'only %d filled cells' % len(scr), ''
            wrong = []
            for a, b in zip(scr, pr):
                if '--pnb-paper' in a['st']: wrong.append('%s %s carries a twin: %s' % (a['n'], a['txt'], a['st'][:120])); continue
                inline = re.search(r'(?:^|;)\s*color:\s*([^;]+)', a['st'])
                want_fg = rgb(inline.group(1)) if inline else BLACK
                if rgb(b['bg']) != rgb(a['bg']): wrong.append('%s %s prints %s; its screen fill is %s' % (a['n'], a['txt'], b['bg'], a['bg']))
                elif rgb(b['fg']) != want_fg: wrong.append('%s %s prints its text %s; want %s' % (a['n'], a['txt'], b['fg'], want_fg))
            snap(t, sel)
            return '; '.join(wrong[:4]), '%d cells as they show' % len(pr)
        finally: t.close()
    return f


for _th in LIGHT: check('K-' + _th[6:])(light_flat(_th))


def unit(theme):
    def f():
        t, sel = page(theme)
        try:
            th, u = t.js('HP.theme()'), t.js('HP.unit()')
            wrong, n = [], 0
            vals = [i / 10.0 for i in range(11)]
            if not th['dark']:
                bad = [r for r in u if any(x for x in u[r])]
                return ('a light theme gives twins: %s' % bad) if bad else '', 'no twins'
            for r in ('brand', 'warm', 'cool', 'diverging', 'mono'):
                ramp = paper_ramp(r, th['p'])
                for v, got in zip(vals, u[r]):
                    if not got: wrong.append('%s %.1f: no twin (%r)' % (r, v, got)); break
                    m = re.match(r'^--pnb-paper:(#[0-9a-f]{6});--pnb-paper-ink:(#[0-9a-f]{6})$', got)
                    if not m: wrong.append('%s %.1f: %r' % (r, v, got)); break
                    want = sample(ramp, v)
                    if not near(rgb(m.group(1)), want, 2): wrong.append('%s %.1f: %s; want %s' % (r, v, m.group(1), '#%02x%02x%02x' % want)); continue
                    c = contrast(want, BLACK)
                    if abs(c - 4.5) > 0.05 and rgb(m.group(2)) != ink(want): wrong.append('%s %.1f: ink %s; want %s' % (r, v, m.group(2), ink(want)))
                    n += 1
            if any((x or '').find('--pnb-paper-ink') >= 0 for x in u['keep']) or not all(u['keep']): wrong.append('text=keep: %s' % u['keep'][:3])
            if any(u['bar']): wrong.append('a data bar gives a twin: %s' % u['bar'][:3])
            return '; '.join(wrong[:4]), '%d twins as worked out here' % n
        finally: t.close()
    return f


for _th in (MIDNIGHT, MATRIX, AMBER, 'theme-neon-pulse', 'theme-blueprint'): check('M-' + _th[6:])(unit(_th))
check('M-light')(unit('theme-default'))
check('G-grouped')(dark_flat(MIDNIGHT, 'grouped'))


@check('G-row')
def g_row():
    t, sel = page(MIDNIGHT, snippet='heatmap(row, V_AMOUNT)', qs='')
    try:
        th = t.js('HP.theme()')
        q = 'HP.rows(%s)' % json.dumps(sel)
        scr, pr = t.js(q), on_paper(t, q)
        if len(scr) < 10: return 'only %d painted rows' % len(scr), ''
        wrong, worst = [], 99
        for a, b in zip(scr, pr):
            want, off = placed(rgb(a['bg']), th)
            got = rgb(b['bg'])
            if off > 0.03: wrong.append('a row fill %s off the screen ramp' % a['bg']); continue
            if not near(got, want, 4): wrong.append('a row prints %s; want %s' % (got, want)); continue
            for fg, cbg, txt in b['cells']:
                if rgb(cbg) not in ((0, 0, 0),) and not cbg.startswith('rgba(0, 0, 0, 0)') and rgb(cbg) != got: wrong.append('cell %s prints %s on the row %s' % (txt, cbg, got)); break
                if rgb(fg) != ink(got): wrong.append('cell %s prints its text %s on %s; want %s' % (txt, fg, got, ink(got))); break
                worst = min(worst, contrast(got, rgb(fg)))
        if worst < 4.5: wrong.append('a cell prints at %.2f:1' % worst)
        return '; '.join(wrong[:4]), '%d rows, the lowest %.2f:1' % (len(pr), worst)
    finally: t.close()


def pivot_check(snippet=None, fill=None):
    def f():
        t, sel = page(MIDNIGHT, 'pivot', snippet=snippet)
        try:
            th = t.js('HP.theme()')
            scr, pr = t.js('HP.pv()'), on_paper(t, 'HP.pv()')
            if len(scr['body']) < 20: return 'only %d filled pivot cells' % len(scr['body']), ''
            wrong = []
            body = [(a, b) for a, b in zip(scr['body'], pr['body']) if not a['gt']]
            if fill:
                for a, b in body:
                    if '--pnb-paper:' in a['st']: wrong.append('a twin under the format() fill: %s' % a['st'][:140]); break
                    if rgb(b['bg']) != rgb(fill): wrong.append('a cell prints %s; want the format() fill %s' % (b['bg'], fill)); break
                return '; '.join(wrong), '%d cells print the rule\'s fill' % len(body)
            worst = judge([a for a, b in body], [b for a, b in body], th, wrong) if not snippet else 99
            if snippet:     # format() colour: magenta where it shows, and the paper fill
                for a, b in body:
                    want, off = placed(rgb(a['bg']), th)
                    if not near(rgb(b['bg']), want, 4): wrong.append('a cell prints %s; want %s' % (b['bg'], want)); break
                    if rgb(a['fg']) == (255, 0, 255) and rgb(b['fg']) != (255, 0, 255): wrong.append('the format() colour prints %s (the ink over it)' % b['fg']); break
                    if '--pnb-paper-ink' in a['st'] and rgb(a['fg']) == (255, 0, 255): wrong.append('an ink under the format() colour: %s' % a['st'][:160]); break
                if not any(rgb(a['fg']) == (255, 0, 255) for a, b in body): wrong.append('the format() colour shows nowhere')
            gts = pr['gt']
            if not gts: wrong.append('no Grand Total cells')
            for g in gts:
                if rgb(g['bg']) != (238, 238, 238) or rgb(g['fg']) != (0, 0, 0): wrong.append('a Grand Total cell prints %s / %s; want #eee / black' % (g['bg'], g['fg'])); break
            snap(t, '#pivotResultTable')
            return '; '.join(wrong[:4]), '%d cells, %d Grand Total cells' % (len(body), len(gts)) + (', the lowest %.2f:1' % worst if worst < 99 else '')
        finally: t.close()
    return f


check('G-pivot')(pivot_check())
check('W-pvformat')(pivot_check(snippet="format(cell, V_AMOUNT, 'color: #ff00ff')"))
check('W-pvfill')(pivot_check(snippet="format(cell, V_AMOUNT, 'background-color: #ffff00')", fill='#ffff00'))


@check('W-format')
def w_format():
    t, sel = page(MIDNIGHT, snippet="format(cell, V_AMOUNT, 'color: #ff00ff')")
    try:
        th = t.js('HP.theme()')
        q = 'HP.cells(%s, ["V_AMOUNT"])' % json.dumps(sel)
        scr, pr = t.js(q), on_paper(t, q)
        if len(scr) < 10: return 'only %d filled cells' % len(scr), ''
        wrong, shown = [], 0
        for a, b in zip(scr, pr):
            want, off = placed(rgb(a['bg']), th)
            if not near(rgb(b['bg']), want, 4): wrong.append('%s prints %s; want %s' % (a['txt'], b['bg'], want)); continue
            if rgb(a['fg']) == (255, 0, 255):
                shown += 1
                if rgb(b['fg']) != (255, 0, 255): wrong.append('%s: the format() colour prints %s' % (a['txt'], b['fg']))
            elif rgb(b['fg']) != ink(rgb(b['bg'])): wrong.append('%s: the heat\'s own text prints %s; want the ink' % (a['txt'], b['fg']))
        if not shown: wrong.append('the format() colour shows nowhere')
        return '; '.join(wrong[:4]), '%d cells, %d in the rule\'s colour' % (len(pr), shown)
    finally: t.close()


def hl_check(css, want_fill=None, want_fg=None):
    def f():
        t, sel = page(MIDNIGHT, extra={'columnHighlights': {'V_AMOUNT': [{'w': '', 'css': css}]}})
        try:
            th = t.js('HP.theme()')
            q = 'HP.cells(%s, ["V_AMOUNT"])' % json.dumps(sel)
            scr, pr = t.js(q), on_paper(t, q)
            if len(scr) < 10: return 'only %d filled cells' % len(scr), ''
            wrong = []
            for a, b in zip(scr, pr):
                if want_fill:
                    if '--pnb-paper:' in a['st']: wrong.append('%s: a twin under the highlight fill (%s)' % (a['txt'], a['st'][:140])); break
                    if rgb(b['bg']) != rgb(want_fill): wrong.append('%s prints %s; want the highlight fill' % (a['txt'], b['bg'])); break
                else:
                    if '--pnb-paper-ink' in a['st']: wrong.append('%s: an ink under the highlight colour (%s)' % (a['txt'], a['st'][:160])); break
                    if rgb(b['fg']) != rgb(want_fg): wrong.append('%s: its text prints %s; want the highlight colour %s' % (a['txt'], b['fg'], want_fg)); break
                    want, off = placed(rgb(a['bg']), th)
                    if not near(rgb(b['bg']), want, 4): wrong.append('%s prints %s; want the paper %s' % (a['txt'], b['bg'], want)); break
            return '; '.join(wrong), '%d cells' % len(pr)
        finally: t.close()
    return f


check('W-hlfill')(hl_check('background-color: #ffff00', want_fill='#ffff00'))
check('W-hlcolor')(hl_check('color: #ff00ff', want_fg='#ff00ff'))


@check('S-flat')
def s_flat():
    t, sel = page(MIDNIGHT)
    try:
        q = 'HP.cells(%s, %s)' % (json.dumps(sel), json.dumps(COLS))
        wrong = []
        got = t.js('HP.theme_to("theme-default")')
        if got != 'theme-default': return 'the theme did not switch (%s)' % got, ''
        scr, pr = t.js(q), on_paper(t, q)
        left = [a for a in scr if '--pnb-paper' in a['st']]
        if left: wrong.append('%d cells keep a twin in Default: %s' % (len(left), left[0]['st'][:140]))
        for a, b in zip(scr, pr):
            if rgb(b['bg']) != rgb(a['bg']): wrong.append('in Default %s prints %s; its fill is %s' % (a['txt'], b['bg'], a['bg'])); break
        got = t.js('HP.theme_to("theme-midnight")')
        th = t.js('HP.theme()')
        scr, pr = t.js(q), on_paper(t, q)
        worst = judge(scr, pr, th, wrong)
        return '; '.join(wrong[:4]), 'back in Midnight: the lowest %.2f:1' % worst
    finally: t.close()


@check('S-pivot')
def s_pivot():
    t, sel = page(MIDNIGHT, 'pivot')
    try:
        wrong = []
        if t.js('HP.theme_to("theme-default")') != 'theme-default': return 'the theme did not switch', ''
        scr, pr = t.js('HP.pv()'), on_paper(t, 'HP.pv()')
        left = [a for a in scr['body'] if '--pnb-paper' in a['st']]
        if left: wrong.append('%d pivot cells keep a twin in Default: %s' % (len(left), left[0]['st'][:140]))
        for a, b in zip(scr['body'], pr['body']):
            if not a['gt'] and rgb(b['bg']) != rgb(a['bg']): wrong.append('in Default a cell prints %s; its fill is %s' % (b['bg'], a['bg'])); break
        t.js('HP.theme_to("theme-midnight")')
        th = t.js('HP.theme()')
        scr, pr = t.js('HP.pv()'), on_paper(t, 'HP.pv()')
        body = [(a, b) for a, b in zip(scr['body'], pr['body']) if not a['gt']]
        worst = judge([a for a, b in body], [b for a, b in body], th, wrong)
        return '; '.join(wrong[:4]), 'back in Midnight: %d cells, the lowest %.2f:1' % (len(body), worst)
    finally: t.close()


@check('S-pvformat')
def s_pvformat():
    t, sel = page(MIDNIGHT, 'pivot', snippet="format(cell, V_AMOUNT, 'color: #ff00ff')")
    try:
        wrong = []
        if t.js('HP.theme_to("theme-matrix")') != 'theme-matrix': return 'the theme did not switch', ''
        th = t.js('HP.theme()')
        scr, pr = t.js('HP.pv()'), on_paper(t, 'HP.pv()')
        n = 0
        for a, b in zip(scr['body'], pr['body']):
            if a['gt']: continue
            if rgb(a['fg']) == (255, 0, 255):
                n += 1
                if '--pnb-paper-ink' in a['st']: wrong.append('an ink under the format() colour after the switch: %s' % a['st'][:180]); break
                if rgb(b['fg']) != (255, 0, 255): wrong.append('the format() colour prints %s after the switch' % b['fg']); break
            want, off = placed(rgb(a['bg']), th)
            if not near(rgb(b['bg']), want, 4): wrong.append('in Matrix a cell prints %s; want %s' % (b['bg'], want)); break
        if not n: wrong.append('the format() colour shows nowhere after the switch')
        return '; '.join(wrong), '%d cells in the rule\'s colour' % n
    finally: t.close()


@check('S-clear')
def s_clear():
    t, sel = page(MIDNIGHT)
    try:
        t.js("(function () { window.Penumbra.setShade('V_AMOUNT', ''); return HP.sleep(600); })()")
        q = """(function (sel) {
          var tb = document.querySelector(sel), ths = tb.querySelectorAll('thead th'), p = -1, out = [];
          for (var i = 0; i < ths.length; i++) if (String(ths[i].getAttribute('data-colname')).toUpperCase() === 'V_AMOUNT') p = i;
          Array.prototype.forEach.call(tb.tBodies[0].rows, function (r) { var c = r.cells[p]; out.push([c.getAttribute('style') || '', getComputedStyle(c).backgroundColor]); });
          return out;
        })(%s)""" % json.dumps(sel)
        scr, pr = t.js(q), on_paper(t, q)
        wrong = []
        left = [s for s, bg in scr if '--pnb-paper' in s]
        if left: wrong.append('%d cells keep a twin with no Shading: %s' % (len(left), left[0][:120]))
        bad = [bg for s, bg in pr if rgb(bg) != WHITE]
        if bad: wrong.append('%d cells print a colour with no Shading (%s)' % (len(bad), bad[0]))
        other = t.js('HP.cells(%s, ["X_COL06"])' % json.dumps(sel))
        if len(other) < 10: wrong.append('the other column lost its shading (%d cells)' % len(other))
        return '; '.join(wrong), '%d cells plain' % len(scr)
    finally: t.close()


# Chrome's own PDF: its filled shapes replayed in order (no text, gradients or clips: a shape fills its bounding box), so a colour
# painted and then covered counts for nothing (databars' replay).
PDFTOK = re.compile(rb'\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[|\]|/[^\s/\[\]()<>]+|[-+]?\d*\.?\d+|[A-Za-z\'"*]+')


def replay(pdf, W=820, H=820):   # the app prints landscape: 792 x 612
    import zlib
    total = collections.Counter()
    for m in re.finditer(rb'stream\r?\n', pdf):
        end = pdf.find(b'endstream', m.end())
        try: data = zlib.decompress(pdf[m.end():end])
        except Exception: continue
        if b' re' not in data or b'BT' not in data: continue
        grid, pal, ids = [bytearray(W) for _ in range(H)], [None], {}
        ctm, stack, fill, path, nums, last = [1, 0, 0, 1, 0, 0], [], (0, 0, 0), [], [], b''
        def dev(x, y): return (x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5])
        for tk in PDFTOK.finditer(data):
            tt = tk.group()
            if tt[:1] == b'/': last = tt; nums = []; continue
            if tt[:1] in b'(<[]': nums = []; continue
            try: nums.append(float(tt)); continue
            except ValueError: pass
            op = tt.decode('latin-1')
            if op == 'q': stack.append((ctm[:], fill))
            elif op == 'Q':
                if stack: ctm, fill = stack.pop()
            elif op == 'cm' and len(nums) >= 6:
                a, b = nums[-6:], ctm
                ctm = [a[0]*b[0] + a[1]*b[2], a[0]*b[1] + a[1]*b[3], a[2]*b[0] + a[3]*b[2], a[2]*b[1] + a[3]*b[3], a[4]*b[0] + a[5]*b[2] + b[4], a[4]*b[1] + a[5]*b[3] + b[5]]
            elif op == 'rg' and len(nums) >= 3: fill = tuple(int(round(v * 255)) for v in nums[-3:])
            elif op == 'g' and nums: fill = (int(round(nums[-1] * 255)),) * 3
            elif op == 'cs': fill = 'pattern' if last == b'/Pattern' else fill
            elif op == 're' and len(nums) >= 4:
                x, y, w, h = nums[-4:]; path.append([dev(x, y), dev(x + w, y + h)])
            elif op == 'm' and len(nums) >= 2: path.append([dev(nums[-2], nums[-1])])
            elif op in ('l', 'c', 'v', 'y') and len(nums) >= 2 and path:
                for k in range(0, len(nums) - 1, 2): path[-1].append(dev(nums[k], nums[k + 1]))
            elif op in ('f', 'F', 'f*', 'B', 'B*', 'b', 'b*'):
                if fill != 'pattern':
                    if fill not in ids: ids[fill] = len(pal); pal.append(fill)
                    cid = ids[fill]
                    for sp in path:
                        if len(sp) < 2: continue
                        xs, ys = [p[0] for p in sp], [p[1] for p in sp]
                        xa, xb, ya, yb = max(0, int(round(min(xs)))), min(W, int(round(max(xs)))), max(0, int(round(min(ys)))), min(H, int(round(max(ys))))
                        if xb > xa:
                            for yy in range(ya, yb): grid[yy][xa:xb] = bytes([cid]) * (xb - xa)
                path = []
            elif op in ('n', 'S', 's'): path = []
            nums = []
        for row in grid:
            for k, v in collections.Counter(row).items():
                if k: total[pal[k]] += v
    return total


def pdf_check(theme):
    def f():
        t, sel = page(theme)
        try:
            th = t.js('HP.theme()')
            scr = t.js('HP.cells(%s, %s)' % (json.dumps(sel), json.dumps(COLS)))
            pdf = base64.b64decode(t.call('Page.printToPDF', {'printBackground': False})['data'])
            got = replay(pdf)
            wrong = []
            screen = set(rgb(a['bg']) for a in scr) - {WHITE}
            paper = set(placed(rgb(a['bg']), th)[0] for a in scr) - {WHITE}
            left = dict((c, got[c]) for c in screen if got.get(c, 0) > 0 and c not in paper)
            if left: wrong.append('screen fills reach paper: %s pt2' % dict(list(left.items())[:4]))
            seen = [c for c in paper if any(near(c, g, 3) and n > 50 for g, n in got.items() if g != 'pattern')]
            if len(seen) < len(paper) * 0.8: wrong.append('only %d of %d paper fills on paper' % (len(seen), len(paper)))
            return '; '.join(wrong), '%d paper fills seen, %d screen fills left' % (len(seen), len(left))
        finally: t.close()
    return f


check('D-midnight')(pdf_check(MIDNIGHT))
check('D-terminal')(pdf_check(AMBER))

# what each mutant takes out (main.css or main.js), and the checks that must turn red without it
P_ALL = ['P-' + _th[6:] for _th in DARK]
MUTANTS = collections.OrderedDict([
    # main.css
    ('cellfill', ('css', re.compile(r'    td:not\(#pnb-print\):not\(#pnb-print-2\):not\(#pnb-print-3\)\[style\*="--pnb-paper:"\] \{\n        background-color: var\(--pnb-paper\) !important;\n    \}\n'), '',
                  P_ALL + ['G-grouped', 'G-pivot', 'S-flat', 'S-pivot', 'D-midnight', 'D-terminal', 'W-format', 'W-hlcolor'])),
    ('cellink', ('css', re.compile(r'    td:not\(#pnb-print\):not\(#pnb-print-2\):not\(#pnb-print-3\)\[style\*="--pnb-paper-ink:"\] \{\n        color: var\(--pnb-paper-ink\) !important;\n    \}\n'), '',
                 ['P-midnight', 'S-flat'])),
    ('rowfill', ('css', re.compile(r'    tr:not\(#pnb-print\):not\(#pnb-print-2\):not\(#pnb-print-3\)\[style\*="--pnb-paper:"\] \{\n        background-color: var\(--pnb-paper\) !important;\n    \}\n'), '', ['G-row'])),
    ('rowink', ('css', re.compile(r'    tr\[style\*="--pnb-paper-ink:"\] > td[^{]*\{\n        color: var\(--pnb-paper-ink\) !important;\n    \}\n'), '', ['G-row'])),
    # main.js
    ('nopaper', ('js', "                if (!paperRamp) return '';\r\n", "                return '';\r\n", P_ALL + ['M-midnight', 'M-matrix', 'M-terminal', 'G-pivot', 'G-row', 'D-midnight'])),
    ('nodeepen', ('js', "            var hue = function (c) { return paper ? deepen(c) : c; };\r\n", "            var hue = function (c) { return c; };\r\n",
                  ['P-midnight', 'P-matrix', 'P-terminal', 'P-blueprint', 'M-midnight', 'M-matrix', 'M-terminal'])),
    ('nowhite', ('js', "            if (paper) { surface = [255, 255, 255]; textMain = [17, 17, 17]; }\r\n", "", P_ALL + ['M-midnight', 'G-pivot', 'D-midnight'])),
    ('inkover', ('js', "                if (fg && fg !== 'rgb(0, 0, 0)' && fg !== 'rgb(255, 255, 255)') p = p.split(';')[0];\r\n", "", ['W-format'])),
    ('notrim', ('js', "        if (end < 0 || st.indexOf(':', end) < 0) return st;   // nothing after the twin\r\n", "        return st;\r\n", ['W-pvformat', 'W-pvfill'])),
    ('nohlfill', ('js', "        if (('background-color' in css || 'background' in css) && el.style.getPropertyValue('--pnb-paper')) el.style.removeProperty('--pnb-paper');\r\n", "", ['W-hlfill'])),
    ('nohlcolor', ('js', "        if ('color' in css && el.style.getPropertyValue('--pnb-paper-ink')) el.style.removeProperty('--pnb-paper-ink');\r\n", "", ['W-hlcolor'])),
    ('nooff', ('js', "            if (!p && el.style.getPropertyValue('--pnb-paper')) el.style.removeProperty('--pnb-paper');\r\n", "", ['S-flat'])),
    ('noguard', ('js', "if (p === '--pnb-paper-ink' && !ownFg) return; ", "", ['S-pvformat'])),
    ('noclear', ('js', "                    c.style.removeProperty('--pnb-paper');       // (heatprint)\r\n", "", ['S-clear'])),
])


def run(names):
    out = collections.OrderedDict()
    for nm in names:
        CUR[0] = nm; t0 = time.time()
        try: bad, seen = CHECKS[nm]()
        except Exception as e: bad, seen = 'failed: %s' % str(e)[:300], ''
        out[nm] = bad
        print('%-4s %-22s %5.1fs  %s' % ('FAIL' if bad else 'ok', nm, time.time() - t0, bad or seen), flush=True)
    return out


def mutate(text, a, b):
    if isinstance(a, str):
        if text.count(a) != 1: raise SystemExit('mutant text found %d times: %r' % (text.count(a), a[:90]))
        return text.replace(a, b)
    if len(a.findall(text)) != 1: raise SystemExit('mutant pattern found %d times: %s' % (len(a.findall(text)), a.pattern[:90]))
    return a.sub(b, text)


t_all = time.time()
names = [n for n in CHECKS if not only or n in only.split(',')]
if only and len(names) != len(only.split(',')): raise SystemExit('no such check: %s' % ', '.join(set(only.split(',')) - set(CHECKS)))
with Rig(app, keep=keep, size='900,1000') as rig:
    rig_ref[0] = rig
    if all_mutants or one_mutant:
        src = {'css': rig.read('css/main.css').replace('\r\n', '\n'), 'js': rig.read('js/main.js')}
        todo = [m for m in MUTANTS if all_mutants or m in one_mutant.split(',')]
        missed = []
        for m in todo:
            kind, a, b, must = MUTANTS[m]
            rig.put('main.' + kind, mutate(src[kind], a, b))
            print('--- mutant %s' % m, flush=True)
            res = run(must)
            rig.put('main.' + kind, src[kind])
            green = [k for k, v in res.items() if not v]
            if green: missed.append('%s left %s green' % (m, ', '.join(green)))
        print('MUTANTS %d, caught %d%s' % (len(todo), len(todo) - len(missed), ('; ' + '; '.join(missed)) if missed else ''))
        sys.exit(1 if missed else 0)
    res = run(names)
bad = [k for k, v in res.items() if v]
print('PASS %d FAIL %d  (%.0fs)%s' % (len(res) - len(bad), len(bad), time.time() - t_all, ('  ' + ', '.join(bad)) if bad else ''))
sys.exit(1 if bad else 0)
