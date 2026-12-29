# =============================================================================
# databars - data bars and pasted rows in every theme, and a data-bar cell under the mouse, 2026-12-09 (barfix)
#   py -3 run.py [--app DIR] [--only CHECK,CHECK] [--mutants | --mutant NAME,NAME] [--shots DIR] [--keep]
# WHY. A data bar (Shading > Data bars, &shade=COL|bar, a pivot value's Data bars) is a picture its cell carries, written inline
# (background-image: a gradient that stops at the value's share). A pasted row (Add rows) wears an amber wash, a picture too. Until
# css\main.css barfix:
#   - Chalkboard and Amber Terminal pin a picture of their own to every cell of a small table (fixed to the window). The bar took that
#     attachment, and Chalkboard's size and place, and was drawn as wide as the window from the window's edge: it showed nothing, or
#     filled its cell whatever its value.
#   - Under the mouse the rest of a data-bar cell showed the row's own light hover band (it is left out of the cell hover colour, as a
#     fill is): near white, and on a dark theme its light number all but vanished (contrast 1.1 in 13 themes).
#   - The wash lost to those pictures: Chalkboard's on a small table, Amber Terminal's lines on every table.
#   - (barfix2, the same day) A data bar takes the wash's place on a pasted row, in every theme: the rest of its cell showed no tint.
#   - (barfix3, the same day) On paper a pasted row's flat tint took its data bars and its fills (impfix4's print rule).
#   - (barfix4, the same day) On paper the rest of EVERY data-bar cell showed its row's own colour: a dark theme's, under black text.
#   - (barfix5, the same day) On paper a dark theme's bar kept its screen colour, picked for the theme's LIGHT text: the black print
#     number on it read at 2.3 to 3.8:1. And barfix4's white made a hole in a row a rule painted (its bar cell printed white).
# Checks:
#   bars    B-<theme>-<view>  the bar's colour runs from the cell's left edge to its share of the cell (3 px either way), along its top and
#                         bottom lines: flat, grouped and pivot tables, small (the cells carry the theme's picture) and big (they do not)
#   hover   H-<theme>     in EVERY theme of the registry, the mouse on a data-bar cell's row: the rest of the cell takes the theme's hover
#                         colour (Graphite & Brass, whose hover turns the text dark: its surface), and the number reads on it and on its
#                         bar (4.5:1). H-grouped, H-pivot, H-pivot-brass, H-big: a group, a pivot, a big Chalkboard table
#   pasted  P-<theme>-<view>  a pasted row's cell wears the wash over exactly what its neighbours wear (the theme's picture), and is
#                         warmer than the same cell two rows down. P-fill-<theme>: a cell with a fill of its own, the wash alone over it
#   pins    N-<theme>     a pasted row on a big table pins nothing to the window (its lines scroll with it, as the other rows' do)
#   tint    T-<theme>     in EVERY theme, a data-bar cell of a pasted row: behind its bar the cell takes the wash as a colour, so the
#                         rest of it is the same cell two rows down washed (6 levels); the bar stays where it was, the number reads (4.5:1).
#                         T-grouped, T-pivot, T-big, T-big-amber. U-<theme>, U-grouped, U-big, U-pivot, U-pivot-brass: under the mouse,
#                         the hover colour washed, as its neighbours (Graphite & Brass: its surface, washed). F-frozen: a frozen one,
#                         the columns scrolled under it, stays solid; F-frozen-hover: under the mouse too
#   paper   R-<theme>     in EVERY theme, in PRINT media, a pasted row: its data bar prints where it was, on the flat tint (#fbefc9) as the
#                         rest of the row; a plain cell takes the tint alone, a filled one keeps its fill under the wash (3 levels); all
#                         three print their colours (print-color-adjust: exact); the rows two down keep their bar and fill.
#                         R-grouped, R-pivot (no fill: every value cell has a bar), R-big, R-big-amber. R-both: a cell with a fill AND
#                         a bar keeps both, untinted, as on screen. And the bar cell two rows down prints white behind its bar
#                         (barfix4), as every plain cell does. R-pdf-midnight, R-pdf-amber: Chrome's own PDF (background graphics
#                         off), its filled shapes replayed in order: the rows' own colours cover nothing on paper, the pasted tint does.
#                         (barfix5) In a dark theme each R- check wants the bars washed on paper, their colour * 0.6 + the cell's ground
#                         * 0.4 (3 levels; the pasted tint, white), the number at 4.5:1 or better on them; in a light one, as they are
#   wash    W-band-<theme>  a bar in the pivot's total band (#eee): washed with the band in a dark theme, as it is in a light one.
#                         W-row-<theme>: a row a highlight rule painted (blue): its bar cell prints the row's colour behind its bar,
#                         and a dark theme washes the bar with it; W-row-custom: a row painted in a colour of its own keeps its bar as
#                         it is; W-row-pasted: such a row, pasted, takes the tint, its bar the tint's wash. W-heat-<theme>: a
#                         heatmap(row) row in its paper colour (heatprint): the same, its bar washed with that colour. W-pdf-<theme>:
#                         Chrome's own PDF: every bar lies under its ground at 40% in a dark theme (the pasted row's under the tint),
#                         under nothing in a light one
# Edge headless, the real main.js on the links suite's harness (its server stubbed). Stages into %TEMP%\pnb_dbr_* and removes it; writes
# nothing to the webroot. --app DIR: the app under test (default: live). --mutants undoes one part of the fix at a time: the checks
# named there must turn red. Eleven minutes; the mutants twenty.
# =============================================================================
import base64, collections, json, os, re, sys, time
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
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

CHALK, AMBER, MIDNIGHT, BRASS = 'theme-blueprint', 'theme-terminal', 'theme-midnight', 'theme-graphite-brass'
SHADE = 'shade=V_AMOUNT%7Cbar'
GROUPED = {'groupBy': 'V_STATUS'}
PIVOT = {'pivot': {'v': 2, 'rows': ['V_STATUS'], 'cols': ['V_DATE:month'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': 1}}
BARPIVOT = {'pivot': dict(PIVOT['pivot'], aggShade=['bar'])}
PVDATA = rig_rows(200, 8)
for _i, _r in enumerate(PVDATA):      # every state in every month, the amounts apart: bars from a quarter of the cell to all of it
    _r['V_STATUS'] = ('Open', 'Closed', 'Pending', 'Archived')[_i % 4]
    _r['V_DATE'] = '2026-%02d-%02d' % ((_i // 4) % 12 + 1, 1 + _i % 27)
    _r['V_AMOUNT'] = ((_i % 4) + 1) * ((_i // 4) % 12 + 1) * 1000 + 0.5
WASH = 'linear-gradient(rgba(240, 180, 0, 0.18), rgba(240, 180, 0, 0.18))'
TABLE = {'flat': '#resultsTable', 'big': '#resultsTable', 'grouped': '#groupedResultsContainer .group-content table', 'pivot': '#pivotResultTable'}

HELP = r"""window.DB = {
  find: function (sel, lo, hi, top) {
    var tb = document.querySelector(sel); if (!tb) return { err: 'no ' + sel };
    var rows = tb.tBodies[0].rows, vh = innerHeight, n = 0;
    for (var i = 0; i < rows.length && i < 80; i++) {
      for (var j = 1; j < rows[i].cells.length; j++) {
        var c = rows[i].cells[j], st = c.getAttribute('style') || '';
        if (st.indexOf('linear-gradient(90deg') < 0) continue;
        n++;
        var m = /transparent ([\d.]+)%/.exec(st), b = c.getBoundingClientRect();
        if (m && +m[1] >= lo && +m[1] <= hi && b.top >= top && b.bottom <= vh - 150 && b.left >= 0 && b.right <= innerWidth) return DB.cell(sel, i, j);
      }
    }
    return { err: 'no bar cell in view (' + n + ' bars)' };
  },
  cell: function (sel, i, j) {
    var c = document.querySelector(sel).tBodies[0].rows[i].cells[j], b = c.getBoundingClientRect(), cs = getComputedStyle(c), st = c.getAttribute('style') || '';
    var col = /linear-gradient\(90deg,\s*(#[0-9a-fA-F]{6}|rgba?\([^)]*\))/.exec(st), w = /transparent ([\d.]+)%/.exec(st);
    return { row: i, col: j, x: b.left, y: b.top, w: b.width, h: b.height, bl: parseFloat(cs.borderLeftWidth), br: parseFloat(cs.borderRightWidth),
             pct: w ? +w[1] : null, bar: col ? col[1] : null, att: cs.backgroundAttachment, size: cs.backgroundSize, img: cs.backgroundImage,
             bg: cs.backgroundColor, color: cs.color, body: (document.body.className.match(/pnb-(big|long)-table/g) || []).join(' ') };
  },
  // what a background colour written as that resolves to on this page
  colour: function (v) { var d = document.createElement('div'); d.style.backgroundColor = v; document.body.appendChild(d); var c = getComputedStyle(d).backgroundColor; d.remove(); return c; },
  centre: function (sel, i, j) { var b = document.querySelector(sel).tBodies[0].rows[i].cells[j].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; },
  pins: function (sel) {
    var n = 0, all = document.querySelectorAll(sel + ' tbody *');
    for (var i = 0; i < all.length; i++) { var cs = getComputedStyle(all[i]); if (cs.backgroundImage !== 'none' && cs.backgroundAttachment.indexOf('fixed') >= 0) n++; }
    return n;
  }
}"""


def rgb(s):
    s = s.strip()
    if s.startswith('#'): return tuple(int(s[k:k + 2], 16) for k in (1, 3, 5))
    return tuple(int(float(v)) for v in re.findall(r'[\d.]+', s)[:3])


def lum(c):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(v) for v in c[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 2)


def near(a, b, tol): return max(abs(x - y) for x, y in zip(a, b)) <= tol


SHOT_N = [0]
def grab(t, c):
    SHOT_N[0] += 1
    p = os.path.join(rig_ref[0].stage, 'g%d.png' % SHOT_N[0])
    t.shot(p, {'x': c['x'], 'y': c['y'], 'width': c['w'], 'height': c['h']})
    im = Image.open(p).convert('RGB'); im.load()
    if shots:
        os.makedirs(shots, exist_ok=True); im.save(os.path.join(shots, '%s_%d.png' % (CUR[0], SHOT_N[0])))
    return im


def span(im, want, tol=16):
    """where the bar's colour starts and ends along the top and the bottom line (None: nowhere)"""
    out = []
    for y in (2, im.height - 3):
        xs = [x for x in range(im.width) if near(im.getpixel((x, y)), want, tol)]
        out.append((min(xs), max(xs) + 1) if xs else None)
    return out


def median(im, x0, x1):
    px = [im.getpixel((x, y)) for y in (2, im.height - 3) for x in range(max(0, int(x0)), min(im.width, int(x1)))]
    return tuple(sorted(p[k] for p in px)[len(px) // 2] for k in range(3)) if px else None


def move(t, x, y):
    t.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'none'})
    t.js('new Promise(function (r) { setTimeout(r, 350); })')


rig_ref, CUR, NAME = [None], [''], [0]
def page(theme, view, bars=True, state=None):
    """a page of that view in that theme, its helper loaded; the table's selector"""
    NAME[0] += 1; rig = rig_ref[0]; nm = 'p%d' % NAME[0]
    if view == 'flat': t = rig.open(nm, theme=theme, qs=SHADE if bars else '', n=40, cols=8, state=state)
    elif view == 'big': t = rig.open(nm, theme=theme, qs=SHADE if bars else '', n=600, cols=8)
    elif view == 'grouped': t = rig.open(nm, theme=theme, qs=SHADE if bars else '', n=40, cols=8, state=GROUPED)
    elif view == 'pivot': t = rig.open(nm, theme=theme, n=200, cols=8, state=BARPIVOT if bars else PIVOT, answer={'data': PVDATA})
    t.js(HELP)
    if view == 'grouped':
        t.js("(function () { var fx = jQuery.fx, was = fx.off; fx.off = true; document.querySelectorAll('#groupedResultsContainer .group-header')[0].click(); fx.off = was; return new Promise(function (r) { setTimeout(r, 900); }); })()")
    return t, TABLE[view]


CHECKS = collections.OrderedDict()
def check(name):
    def deco(f): CHECKS[name] = f; return f
    return deco


def bar_where(t, sel, view):
    """the bar cell's numbers, and what is wrong with where its bar is drawn"""
    c = t.js("DB.find(%s, %d, %d, %d)" % (json.dumps(sel), 5 if view == 'pivot' else 15, 92 if view == 'pivot' else 55, 100 if view == 'pivot' else 120))
    if not c or c.get('err'): return None, 'no bar cell to look at: %s' % (c or {}).get('err')
    move(t, 3, 3)
    exp = c['bl'] + (c['w'] - c['bl'] - c['br']) * c['pct'] / 100.0
    sp = span(grab(t, c), rgb(c['bar']))
    if all(s and s[0] <= c['bl'] + 2 and abs(s[1] - exp) <= 3 for s in sp): return c, ''
    return c, 'the bar of %s%% runs %s along the top and the bottom line, its style says %.0f..%.0f px (attachment %s, size %s)' % (
        c['pct'], sp, c['bl'], exp, c['att'], c['size'])


def bars(theme, view):
    def f():
        t, sel = page(theme, view)
        try:
            c, bad = bar_where(t, sel, view)
            return bad, '' if bad else '%s%% bar, %s' % (c['pct'], c['body'] or 'small table')
        finally: t.close()
    return f


for _th, _tag in ((CHALK, 'chalk'), (AMBER, 'amber')):
    for _v in ('flat', 'grouped', 'pivot', 'big'):
        check('B-%s-%s' % (_tag, _v))(bars(_th, _v))
check('B-midnight-flat')(bars(MIDNIGHT, 'flat'))


def hover(theme, view):
    def f():
        t, sel = page(theme, view)
        try:
            c, bad = bar_where(t, sel, view)
            if c is None: return bad, ''
            exp = c['bl'] + (c['w'] - c['bl'] - c['br']) * c['pct'] / 100.0
            move(t, *t.js("DB.centre(%s, %d, %d)" % (json.dumps(sel), c['row'], c['col'] - 1)))
            h = t.js("DB.cell(%s, %d, %d)" % (json.dumps(sel), c['row'], c['col']))
            im = grab(t, c)
            rest, txt, bar = median(im, exp + 3, c['w'] - 3), rgb(h['color']), rgb(c['bar'])
            want = t.js("DB.colour(%s)" % json.dumps('var(--bg-surface, #1e2228)' if theme == BRASS else
                                                       'var(--row-hover, %s)' % ('#FFFACD' if view == 'pivot' else '#F0E68C')))
            wrong = []
            if rgb(h['bg']) != rgb(want): wrong.append('the cell is %s under the mouse, its theme says %s' % (h['bg'], want))
            if rest is None or not near(rest, rgb(want), 12): wrong.append('the rest of the cell shows %s' % (rest,))   # 12: Amber Terminal's glass glows a little over it
            if rest is not None and contrast(txt, rest) < 4.5: wrong.append('its number reads at %.2f:1 there' % contrast(txt, rest))
            if contrast(txt, bar) < 4.4: wrong.append('its number reads at %.2f:1 on its bar' % contrast(txt, bar))
            if not all(s and abs(s[1] - exp) <= 3 for s in span(im, bar)): wrong.append('the bar moved')
            return '; '.join(wrong), 'rest %s, number %s: %.2f:1, on the bar %.2f:1' % (rest, txt, contrast(txt, rest) if rest else 0, contrast(txt, bar))
        finally: t.close()
    return f


def theme_ids():
    return re.findall(r"'id' => '(theme-[\w-]+)'", open(os.path.join(app, 'themes_config.php'), encoding='utf-8').read())


THEMES = theme_ids()
# (barfix5) the registry's dark themes: on paper their bars are washed with the cell's ground
DARK = set(_t for _t, _d in re.findall(r"'id' => '(theme-[\w-]+)'[^\n]*?'isDark' => (true|false)", open(os.path.join(app, 'themes_config.php'), encoding='utf-8').read()) if _d == 'true')
if len(DARK) < 10 or MIDNIGHT not in DARK or 'theme-default' in DARK: raise SystemExit('the dark themes were not read: %s' % sorted(DARK))
def paper_wash(c, g): return tuple(int(round(0.6 * x + 0.4 * y)) for x, y in zip(c, g))


def on_bar(im, c, want, what, text=True):
    """(barfix5) what a bar prints along its top and bottom lines, and its number on it"""
    got = median(im, c['bl'] + 3, bar_end(c) - 3)
    if got is None: return ['%s is too short to measure' % what]
    out = []
    if not near(got, want, 3): out.append('%s prints %s; want %s' % (what, got, want))
    if text and contrast(rgb(c['color']), got) < 4.5: out.append('the number reads at %.2f:1 on %s (%s)' % (contrast(rgb(c['color']), got), what, got))
    return out
for _th in THEMES: check('H-' + _th[6:])(hover(_th, 'flat'))
check('H-grouped')(hover(MIDNIGHT, 'grouped'))
check('H-pivot')(hover(MIDNIGHT, 'pivot'))
check('H-pivot-brass')(hover(BRASS, 'pivot'))
check('H-big')(hover(CHALK, 'big'))


def warmth(c): return c[0] - c[2]


def pasted(theme, view, nowater=False, fill=False):
    def f():
        t, sel = page(theme, view, bars=False)
        try:
            if nowater: t.js("document.body.classList.add('pnb-no-watermark')")
            sj = json.dumps(sel)
            if view == 'pivot': (r1, k1), (r2, k2) = (1, 2), (1, 3)
            else: (r1, k1), (r2, k2) = (4, 2), (6, 2)
            if fill:
                for r, k in ((r1, k1), (r2, k2)): t.js("document.querySelector(%s).tBodies[0].rows[%d].cells[%d].style.backgroundColor = '#3a4f6e'" % (sj, r, k))
            ref0 = t.js("DB.cell(%s, %d, %d)" % (sj, r1, k1))
            if view == 'pivot': t.js("document.querySelector(%s).tBodies[0].rows[%d].cells[%d].setAttribute('data-pnb-scratch', '')" % (sj, r1, k1))
            else: t.js("document.querySelector(%s).tBodies[0].rows[%d].classList.add('pnb-scratch-row')" % (sj, r1))
            move(t, 3, 3)
            a, b = t.js("DB.cell(%s, %d, %d)" % (sj, r1, k1)), t.js("DB.cell(%s, %d, %d)" % (sj, r2, k2))
            ma, mb = median(grab(t, a), 6, a['w'] - 6), median(grab(t, b), 6, b['w'] - 6)
            d = warmth(ma) - warmth(mb)
            under = ref0['img']        # what the cell wore before its row was pasted: the theme's picture, or none
            want = WASH if (under == 'none' or fill) else WASH + ', ' + under
            wrong = []
            if a['img'] != want: wrong.append('the pasted cell wears %s; want the wash over %s' % (a['img'][:160], 'its fill' if fill else under[:120]))
            if d < 20: wrong.append('it is only %d warmer than the same cell two rows down (%s vs %s)' % (d, ma, mb))
            return '; '.join(wrong), '%d warmer, %s' % (d, a['body'] or 'small table')
        finally: t.close()
    return f


for _th, _tag in ((CHALK, 'chalk'), (AMBER, 'amber')):
    for _v in ('flat', 'grouped', 'pivot', 'big'):
        check('P-%s-%s' % (_tag, _v))(pasted(_th, _v))
check('P-chalk-nowater')(pasted(CHALK, 'flat', nowater=True))
check('P-midnight-flat')(pasted(MIDNIGHT, 'flat'))
check('P-fill-chalk')(pasted(CHALK, 'flat', fill=True))
check('P-fill-chalk-big')(pasted(CHALK, 'big', fill=True))
check('P-fill-amber')(pasted(AMBER, 'flat', fill=True))


def pins(theme):
    def f():
        t, sel = page(theme, 'big', bars=False)
        try:
            before = t.js("DB.pins('#resultsTable')")
            t.js("[3, 4, 5].forEach(function (i) { document.querySelector('#resultsTable').tBodies[0].rows[i].classList.add('pnb-scratch-row'); })")
            after = t.js("DB.pins('#resultsTable')")
            return ('a pasted row pins %d more boxes to the window' % (after - before)) if after != before else '', '%d boxes pinned in the table body, before and after' % before
        finally: t.close()
    return f


check('N-amber')(pins(AMBER))
check('N-chalk')(pins(CHALK))


# (barfix2) a data-bar cell of a pasted row: its bar takes the wash's place, so the rest of the cell takes the wash as a colour
TINT = 'rgba(240, 180, 0, 0.18)'
PAIR = r"""(function (sel, lim, frozenOnly, least) {
  var tb = document.querySelector(sel), rows = tb.tBodies[0].rows;
  for (var i = 0; i < rows.length - 2 && i < 60; i++) {
    for (var j = 1; j < rows[i].cells.length; j++) {
      var ca = rows[i].cells[j], cb = rows[i + 2].cells[j]; if (!cb) continue;
      var ma = /transparent ([\d.]+)%/.exec(ca.getAttribute('style') || ''), mb = /transparent ([\d.]+)%/.exec(cb.getAttribute('style') || '');
      if (!ma || !mb || +ma[1] > lim || +mb[1] > lim || +ma[1] < (least || 0) || +mb[1] < (least || 0)) continue;
      if (frozenOnly && getComputedStyle(ca).position !== 'sticky') continue;
      var r = rows[i].getBoundingClientRect(), rb = rows[i + 2].getBoundingClientRect(), bc = ca.getBoundingClientRect();
      if (r.top < 110 || rb.bottom > innerHeight - 150 || bc.right > innerWidth - 4) continue;
      var k = j + 1 < rows[i].cells.length && !/gradient/.test(rows[i].cells[j + 1].getAttribute('style') || '') ? j + 1 : j - 1;
      return [i, j, k];
    }
  }
  return null;
})"""


def crgb(s):
    """a computed colour as (r, g, b), color(srgb ...) too: what color-mix() computes to"""
    s = s.strip()
    if s.startswith('color(srgb'): return tuple(int(round(float(v) * 255)) for v in re.findall(r'[\d.]+', s[len('color(srgb'):])[:3])
    return rgb(s)


def alpha(s):
    s = s.strip()
    if s == 'transparent': return 0.0
    if s.startswith('rgba('): return float(re.findall(r'[\d.]+', s)[3])
    if s.startswith('color(') and '/' in s: return float(s.split('/')[1].strip(' )'))
    return 1.0


def washed(c): return tuple(int(round(0.82 * x + 0.18 * y)) for x, y in zip(c, (240, 180, 0)))


def hover_washed(t, theme, view):
    ground = 'var(--bg-surface, #1e2228)' if theme == BRASS else 'var(--row-hover, %s)' % ('#FFFACD' if view == 'pivot' else '#F0E68C')
    return crgb(t.js("DB.colour(%s)" % json.dumps('color-mix(in srgb, %s 82%%, rgb(240, 180, 0))' % ground)))


def paste(t, sj, view, i, j):
    if view == 'pivot': t.js("document.querySelector(%s).tBodies[0].rows[%d].cells[%d].setAttribute('data-pnb-scratch', '')" % (sj, i, j))
    else: t.js("document.querySelector(%s).tBodies[0].rows[%d].classList.add('pnb-scratch-row')" % (sj, i))


def bar_end(c): return c['bl'] + (c['w'] - c['bl'] - c['br']) * c['pct'] / 100.0


def tinted(theme, view, hovered=False):
    def f():
        t, sel = page(theme, view)
        try:
            sj = json.dumps(sel)
            p = t.js(PAIR + '(%s, 80, false)' % sj)
            if not p: return 'no data-bar cell with another two rows down in view', ''
            i, j, k = p
            paste(t, sj, view, i, j)
            if hovered: move(t, *t.js("DB.centre(%s, %d, %d)" % (sj, i, k)))
            else: move(t, 3, 3)
            a, b, n = (t.js("DB.cell(%s, %d, %d)" % (sj, r, c)) for r, c in ((i, j), (i + 2, j), (i, k)))
            ea, eb = bar_end(a), bar_end(b)
            ima = grab(t, a)
            ra, rb, rn = median(ima, ea + 4, a['w'] - 4), median(grab(t, b), eb + 4, b['w'] - 4), median(grab(t, n), 6, n['w'] - 6)
            if None in (ra, rb, rn): return 'nothing to measure right of the bars (%s, %s, %s)' % (ra, rb, rn), ''
            wrong = []
            if hovered:
                want = hover_washed(t, theme, view)
                if crgb(a['bg']) != want: wrong.append('the cell is %s under the mouse; want %s, the hover colour washed' % (a['bg'], want))
                if not near(ra, want, 12): wrong.append('the rest of the cell shows %s' % (ra,))   # 12: Amber Terminal's glass glows over it
                if theme != BRASS and view != 'pivot' and not near(ra, rn, 10): wrong.append('the rest of the cell shows %s, its neighbour %s' % (ra, rn))
            else:
                want = t.js("DB.colour(%s)" % json.dumps(TINT))
                if a['bg'] != want: wrong.append('behind its bar the cell is %s; want the wash, %s' % (a['bg'], want))
                if not near(ra, washed(rb), 6): wrong.append('the rest of the cell shows %s; the same cell two rows down %s, washed %s' % (ra, rb, washed(rb)))
            if contrast(rgb(a['color']), ra) < 4.5: wrong.append('its number reads at %.2f:1 there' % contrast(rgb(a['color']), ra))
            if not all(s and s[0] <= a['bl'] + 2 and abs(s[1] - ea) <= 3 for s in span(ima, rgb(a['bar']))): wrong.append('the bar is not where it was')
            return '; '.join(wrong), 'rest %s, two rows down %s, neighbour %s' % (ra, rb, rn)
        finally: t.close()
    return f


def frozen_tint(hovered=False):
    def f():
        NAME[0] += 1
        t = rig_ref[0].open('fz%d' % NAME[0], theme=MIDNIGHT, qs=SHADE, n=40, cols=19, state={'frozenCols': 4})
        t.js(HELP); sj = json.dumps('#resultsTable')
        try:
            p = t.js(PAIR + '(%s, 80, true)' % sj)
            if not p: return 'no frozen data-bar cell with another two rows down in view', ''
            i, j, k = p
            paste(t, sj, 'flat', i, j)
            moved = t.js("(function () { var w = document.getElementById('results-wrapper'); w.scrollLeft = 400; return new Promise(function (r) { setTimeout(function () { r(w.scrollLeft); }, 400); }); })()")
            if not moved: return 'the table does not scroll sideways', ''
            if hovered: move(t, *t.js("DB.centre(%s, %d, %d)" % (sj, i, j - 1)))     # its frozen neighbour: the rest went under the frozen block
            else: move(t, 3, 3)
            a, b = (t.js("DB.cell(%s, %d, %d)" % (sj, r, j)) for r in (i, i + 2))
            ra, rb = median(grab(t, a), bar_end(a) + 4, a['w'] - 4), median(grab(t, b), bar_end(b) + 4, b['w'] - 4)
            if None in (ra, rb): return 'nothing to measure right of the bars (%s, %s)' % (ra, rb), ''
            wrong = []
            if alpha(a['bg']) < 1: wrong.append('the frozen cell is %s: the columns scrolled under it show through' % a['bg'])
            if hovered:
                want = hover_washed(t, MIDNIGHT, 'flat')
                if crgb(a['bg']) != want: wrong.append('the cell is %s under the mouse; want %s, the hover colour washed' % (a['bg'], want))
                if not near(ra, want, 6): wrong.append('the rest of the cell shows %s' % (ra,))
            elif not (near(ra, rb, 4) or near(ra, washed(rb), 6)): wrong.append('the rest of the cell shows %s; the same cell two rows down %s' % (ra, rb))
            return '; '.join(wrong), '%s, scrolled %spx; rest %s, two rows down %s' % (a['bg'], moved, ra, rb)
        finally: t.close()
    return f


for _th in THEMES: check('T-' + _th[6:])(tinted(_th, 'flat'))
check('T-grouped')(tinted(MIDNIGHT, 'grouped'))
check('T-pivot')(tinted(MIDNIGHT, 'pivot'))
check('T-big')(tinted(CHALK, 'big'))
check('T-big-amber')(tinted(AMBER, 'big'))
for _th, _tag in ((MIDNIGHT, 'midnight'), ('theme-default', 'default'), (CHALK, 'blueprint'), (AMBER, 'terminal'), (BRASS, 'brass')):
    check('U-' + _tag)(tinted(_th, 'flat', hovered=True))
check('U-grouped')(tinted(MIDNIGHT, 'grouped', hovered=True))
check('U-big')(tinted(CHALK, 'big', hovered=True))
check('U-pivot')(tinted(MIDNIGHT, 'pivot', hovered=True))
check('U-pivot-brass')(tinted(BRASS, 'pivot', hovered=True))
check('F-frozen')(frozen_tint())
check('F-frozen-hover')(frozen_tint(hovered=True))


# (barfix3) on paper a pasted row keeps its DATA shading: its bars print on the flat tint, its fills under the wash, as on screen
PAPER = 'rgb(251, 239, 201)'       # impfix4's flat tint for a pasted row on paper (#fbefc9)
FILL = '#cfe0f5'
FREE = r"""(function (sel, i, j, k) {
  var rows = document.querySelector(sel).tBodies[0].rows;
  for (var q = 0; q < rows[i].cells.length; q++) {
    if (q === j || q === k) continue;
    var a = rows[i].cells[q], b = rows[i + 2].cells[q];
    if (!b || /background/.test((a.getAttribute('style') || '') + (b.getAttribute('style') || ''))) continue;
    if (/total|sticky/.test(a.className + ' ' + b.className) || a.colSpan > 1) continue;
    var r = a.getBoundingClientRect(); if (r.right > innerWidth - 4 || r.width < 30) continue;
    return q;
  }
  return -1;
})"""
PCA = r"""(function (sel, i, cols) {
  var row = document.querySelector(sel).tBodies[0].rows[i];
  return cols.map(function (q) { return q < 0 ? 'exact' : getComputedStyle(row.cells[q]).printColorAdjust; });
})"""


def printed(theme, view, both=False):
    def f():
        t, sel = page(theme, view)
        try:
            sj = json.dumps(sel)
            p = t.js(PAIR + '(%s, 80, false, 12)' % sj)
            if not p: return 'no data-bar cell with another two rows down in view', ''
            i, j, k = p
            q = -1 if both else t.js(FREE + '(%s, %d, %d, %d)' % (sj, i, j, k))
            if q < 0 and view != 'pivot' and not both: return 'no third cell in the row to fill', ''
            for c in ((j,) if both else (q,) if q >= 0 else ()):
                t.js("(function (sel, i, c, v) { var rows = document.querySelector(sel).tBodies[0].rows; rows[i].cells[c].style.backgroundColor = v; rows[i + 2].cells[c].style.backgroundColor = v; })(%s, %d, %d, %s)" % (sj, i, c, json.dumps(FILL)))
            if view == 'pivot':
                for c in (j, k, q):
                    if c >= 0: t.js("document.querySelector(%s).tBodies[0].rows[%d].cells[%d].setAttribute('data-pnb-scratch', '')" % (sj, i, c))
            else: t.js("document.querySelector(%s).tBodies[0].rows[%d].classList.add('pnb-scratch-row')" % (sj, i))
            t.call('Emulation.setEmulatedMedia', {'media': 'print'})
            t.js("(function (sel, i) { document.querySelector(sel).tBodies[0].rows[i].scrollIntoView({block: 'center'}); return new Promise(function (r) { setTimeout(r, 300); }); })(%s, %d)" % (sj, i))
            move(t, 3, 3)
            a, b, n = (t.js("DB.cell(%s, %d, %d)" % (sj, r, c)) for r, c in ((i, j), (i + 2, j), (i, k)))
            for c in (a, b, n):
                if c['y'] < 0 or c['y'] + c['h'] > t.js('innerHeight') or c['x'] + c['w'] > t.js('innerWidth'): return 'a cell is out of view on paper: %s' % c, ''
            fillc, wrong = t.js("DB.colour(%s)" % json.dumps(FILL)), []
            ima = grab(t, a); ea = bar_end(a)
            ra = median(ima, ea + 4, a['w'] - 4)
            if ra is None: return 'nothing to measure right of the bar', ''
            dark = theme in DARK
            wa = paper_wash(rgb(a['bar']), rgb(PAPER)) if dark and not both else rgb(a['bar'])     # (barfix5) what its bar prints
            if '90deg' not in a['img']: wrong.append('its bar is gone on paper (%s)' % a['img'][:60])
            elif not all(s and s[0] <= a['bl'] + 2 and abs(s[1] - ea) <= 3 for s in span(ima, wa)): wrong.append('the bar is not where it was (looked for %s)' % (wa,))
            else: wrong += on_bar(ima, a, wa, 'its bar', text=not both)     # a fill AND a bar: as painted (barfix5 leaves it alone)
            if '90deg' not in b['img']: wrong.append('the bar two rows down is gone (%s)' % b['img'][:60])
            elif not both and 'total' not in t.js("document.querySelector(%s).tBodies[0].rows[%d].cells[%d].className" % (sj, i + 2, j)):
                imb = grab(t, b)
                rb = median(imb, bar_end(b) + 4, b['w'] - 4)
                if b['bg'] != 'rgb(255, 255, 255)' or not near(rb, (255, 255, 255), 3): wrong.append('the bar cell two rows down prints %s behind its bar (%s); want white' % (b['bg'], rb))
                wrong += on_bar(imb, b, paper_wash(rgb(b['bar']), (255, 255, 255)) if dark else rgb(b['bar']), 'the bar two rows down')
            pca = t.js(PCA + '(%s, %d, %s)' % (sj, i, json.dumps([j, k, q])))
            if both:
                if a['bg'] != fillc: wrong.append('behind its bar the cell is %s on paper; want its own fill, %s' % (a['bg'], fillc))
                if not near(ra, rgb(fillc), 3): wrong.append('the rest of the cell prints %s; want its fill %s' % (ra, rgb(fillc)))
                if pca[0] != 'exact': wrong.append('it does not force its colours onto paper (%s)' % pca[0])
                return '; '.join(wrong), 'rest %s' % (ra,)
            if a['bg'] != PAPER: wrong.append('behind its bar the cell is %s on paper; want the tint, %s' % (a['bg'], PAPER))
            if not near(ra, rgb(PAPER), 3): wrong.append('the rest of the cell prints %s; want the tint %s' % (ra, rgb(PAPER)))
            rn = median(grab(t, n), 6, n['w'] - 6)
            if n['bg'] != PAPER or n['img'] != 'none' or not near(rn, rgb(PAPER), 3): wrong.append('its plain neighbour prints %s / %s (%s); want the tint alone' % (n['bg'], n['img'][:40], rn))
            got = 'rest %s, neighbour %s' % (ra, rn)
            if q >= 0:
                fa, fb = (t.js("DB.cell(%s, %d, %d)" % (sj, r, q)) for r in (i, i + 2))
                rf, rfb = median(grab(t, fa), 6, fa['w'] - 6), median(grab(t, fb), 6, fb['w'] - 6)
                if fa['bg'] != fillc or fa['img'] != WASH: wrong.append('its filled cell prints %s / %s; want its fill under the wash' % (fa['bg'], fa['img'][:60]))
                if not near(rf, washed(rgb(fillc)), 3): wrong.append('its filled cell shows %s; want %s, the fill washed' % (rf, washed(rgb(fillc))))
                if fb['bg'] != fillc or not near(rfb, rgb(fillc), 3): wrong.append('the fill two rows down prints %s (%s)' % (fb['bg'], rfb))
                got += ', filled %s' % (rf,)
            if pca != ['exact'] * 3: wrong.append('not every cell forces its colours onto paper: %s' % pca)
            return '; '.join(wrong), got
        finally: t.close()
    return f


for _th in THEMES: check('R-' + _th[6:])(printed(_th, 'flat'))
check('R-grouped')(printed(MIDNIGHT, 'grouped'))
check('R-pivot')(printed(MIDNIGHT, 'pivot'))
check('R-big')(printed(CHALK, 'big'))
check('R-big-amber')(printed(AMBER, 'big'))
check('R-both')(printed(MIDNIGHT, 'flat', both=True))


# (barfix4) Chrome's own PDF: its filled shapes replayed in order (no text, gradients or clips: a shape fills its bounding box), so
# a colour painted and then covered counts for nothing. A data bar is a gradient (a /Pattern fill), left out, its box listed. (barfix5)
# A see-through fill (its graphics state's /ca under 1: the dark themes' wash) covers nothing either; it is listed, with its alpha.
PDFTOK = re.compile(rb'\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[|\]|/[^\s/\[\]()<>]+|[-+]?\d*\.?\d+|[A-Za-z\'"*]+')


def paper(pdf, W=620, H=800):
    """what each opaque colour still covers (pt2); the bars' boxes; the see-through fills: (colour, alpha, box)"""
    import zlib
    total, bars_, washes = collections.Counter(), [], []
    objs = dict((int(m.group(1)), m.group(2)) for m in re.finditer(rb'(\d+) 0 obj\s*(.*?)\s*endobj', pdf, re.S))
    ca = {}
    for m in re.finditer(rb'/([A-Za-z]+\d+)\s+(\d+) 0 R', pdf):
        a = re.search(rb'/ca\s+([\d.]+)', objs.get(int(m.group(2)), b''))
        if a: ca[m.group(1)] = float(a.group(1))
    for m in re.finditer(rb'stream\r?\n', pdf):
        end = pdf.find(b'endstream', m.end())
        try: data = zlib.decompress(pdf[m.end():end])
        except Exception: continue
        if b' re' not in data or b'BT' not in data: continue
        grid, pal, ids = [bytearray(W) for _ in range(H)], [None], {}
        ctm, stack, fill, alpha, path, nums, last = [1, 0, 0, 1, 0, 0], [], (0, 0, 0), 1.0, [], [], b''
        def dev(x, y): return (x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5])
        for tk in PDFTOK.finditer(data):
            t = tk.group()
            if t[:1] == b'/': last = t; nums = []; continue
            if t[:1] in b'(<[]': nums = []; continue
            try: nums.append(float(t)); continue
            except ValueError: pass
            op = t.decode('latin-1')
            if op == 'q': stack.append((ctm[:], fill, alpha))
            elif op == 'Q':
                if stack: ctm, fill, alpha = stack.pop()
            elif op == 'cm' and len(nums) >= 6:
                a, b = nums[-6:], ctm
                ctm = [a[0]*b[0] + a[1]*b[2], a[0]*b[1] + a[1]*b[3], a[2]*b[0] + a[3]*b[2], a[2]*b[1] + a[3]*b[3], a[4]*b[0] + a[5]*b[2] + b[4], a[4]*b[1] + a[5]*b[3] + b[5]]
            elif op == 'rg' and len(nums) >= 3: fill = tuple(int(round(v * 255)) for v in nums[-3:])
            elif op == 'g' and nums: fill = (int(round(nums[-1] * 255)),) * 3
            elif op == 'cs': fill = 'pattern' if last == b'/Pattern' else fill
            elif op == 'gs': alpha = ca.get(last[1:], 1.0)
            elif op == 're' and len(nums) >= 4:
                x, y, w, h = nums[-4:]; path.append([dev(x, y), dev(x + w, y + h)])
            elif op == 'm' and len(nums) >= 2: path.append([dev(nums[-2], nums[-1])])
            elif op in ('l', 'c', 'v', 'y') and len(nums) >= 2 and path:
                for k in range(0, len(nums) - 1, 2): path[-1].append(dev(nums[k], nums[k + 1]))
            elif op in ('f', 'F', 'f*', 'B', 'B*', 'b', 'b*'):
                boxes = [(min(p[0] for p in sp), min(p[1] for p in sp), max(p[0] for p in sp), max(p[1] for p in sp)) for sp in path if len(sp) >= 2]
                if fill == 'pattern': bars_.extend(boxes)
                elif alpha < 0.999: washes.extend((fill, alpha, bx) for bx in boxes)
                else:
                    if fill not in ids: ids[fill] = len(pal); pal.append(fill)
                    cid = ids[fill]
                    for bx in boxes:
                        xa, xb, ya, yb = max(0, int(round(bx[0]))), min(W, int(round(bx[2]))), max(0, int(round(bx[1]))), min(H, int(round(bx[3])))
                        if xb > xa:
                            for yy in range(ya, yb): grid[yy][xa:xb] = bytes([cid]) * (xb - xa)
                path = []
            elif op in ('n', 'S', 's'): path = []
            nums = []
        for row in grid:
            for k, v in collections.Counter(row).items():
                if k: total[pal[k]] += v
    return total, bars_, washes


def on_paper(theme):
    def f():
        t, sel = page(theme, 'flat')
        try:
            sj = json.dumps(sel)
            t.js("document.querySelector(%s).tBodies[0].rows[5].classList.add('pnb-scratch-row')" % sj)
            t.call('Emulation.setEmulatedMedia', {'media': 'print'})
            grounds = set(rgb(c) for c in t.js("Array.prototype.map.call(document.querySelector(%s).tBodies[0].rows, function (r) { return getComputedStyle(r).backgroundColor; })" % sj)
                          if not c.startswith('rgba(0, 0, 0, 0)'))
            t.call('Emulation.setEmulatedMedia', {'media': ''})
            pdf = base64.b64decode(t.call('Page.printToPDF', {'printBackground': False})['data'])
            got = paper(pdf)[0]
            wrong = []
            left = dict((g, got.get(g, 0)) for g in grounds if g != (255, 255, 255))
            if not left: wrong.append('no row colour of its own to look for (%s)' % grounds)
            if any(left.values()): wrong.append("the rows' own colours show on paper: %s pt2" % left)
            if got.get((251, 239, 201), 0) < 1000: wrong.append('the pasted row prints no tint (%d pt2): the replay saw nothing' % got.get((251, 239, 201), 0))
            if pdf.count(b'/Pattern') < 1: wrong.append('no gradient on paper: the bars did not print')
            return '; '.join(wrong), 'row colours %s, tint %d pt2' % (left, got.get((251, 239, 201), 0))
        finally: t.close()
    return f


check('R-pdf-midnight')(on_paper(MIDNIGHT))
check('R-pdf-amber')(on_paper(AMBER))


# (barfix5) the wash where the ground is not white, a painted row, and the wash in Chrome's own PDF
BAND = r"""(function () {
  var rows = document.querySelector('#pivotResultTable').tBodies[0].rows, src = null, dst = null;
  for (var i = 0; i < rows.length && !(src && dst); i++) for (var j = 0; j < rows[i].cells.length; j++) {
    var c = rows[i].cells[j], m = /transparent ([\d.]+)%/.exec(c.getAttribute('style') || '');
    if (!src && m && +m[1] >= 30 && +m[1] <= 70) src = c;
    if (!dst && /pivot-grand-total/.test(c.className) && !/90deg/.test(c.getAttribute('style') || '')) dst = c;
  }
  if (!src || !dst) return null;
  dst.setAttribute('style', src.getAttribute('style'));
  dst.scrollIntoView({block: 'center', inline: 'center'});
  return [Array.prototype.indexOf.call(rows, dst.parentNode), dst.cellIndex];
})()"""
HLROW = 'background-color: var(--pnb-hl-blue, #d6e5fa); color: var(--accent-info, #0b5cad);'     # what a Whole row highlight rule writes
OWNROW = 'background-color: rgb(200, 230, 201); color: rgb(0, 0, 0);'     # a row painted in a colour of its own, no paper twin
HEATSNIP = 'heatmap(row, X_COL06)'     # heatprint: in a dark theme the row carries its paper colour (--pnb-paper) and ink beside its fill


def band(theme):
    def f():
        t, sel = page(theme, 'pivot')
        try:
            t.call('Emulation.setEmulatedMedia', {'media': 'print'})
            ij = t.js(BAND)
            if not ij: return 'no bar to copy into the total band', ''
            t.js('new Promise(function (r) { setTimeout(r, 300); })')
            move(t, 3, 3)
            c = t.js("DB.cell(%s, %d, %d)" % (json.dumps(sel), ij[0], ij[1]))
            im = grab(t, c)
            rest = median(im, bar_end(c) + 4, c['w'] - 4)
            wrong = on_bar(im, c, paper_wash(rgb(c['bar']), (238, 238, 238)) if theme in DARK else rgb(c['bar']), 'its bar')
            if c['bg'] != 'rgb(238, 238, 238)' or rest is None or not near(rest, (238, 238, 238), 3): wrong.append('behind its bar the band prints %s (%s); want #eee' % (c['bg'], rest))
            return '; '.join(wrong), 'bar %s, band %s' % (median(im, c['bl'] + 3, bar_end(c) - 3), rest)
        finally: t.close()
    return f


def painted_row(theme, style, pasted=False):
    def f():
        t, sel = page(theme, 'flat')
        try:
            sj = json.dumps(sel)
            p = t.js(PAIR + '(%s, 80, false, 12)' % sj)
            if not p: return 'no data-bar cell with another two rows down in view', ''
            i, j, k = p
            t.js("document.querySelector(%s).tBodies[0].rows[%d].setAttribute('style', %s)" % (sj, i, json.dumps(style)))
            if pasted: paste(t, sj, 'flat', i, j)
            t.call('Emulation.setEmulatedMedia', {'media': 'print'})
            t.js("(function (sel, i) { document.querySelector(sel).tBodies[0].rows[i].scrollIntoView({block: 'center'}); return new Promise(function (r) { setTimeout(r, 300); }); })(%s, %d)" % (sj, i))
            move(t, 3, 3)
            row = rgb(t.js("getComputedStyle(document.querySelector(%s).tBodies[0].rows[%d]).backgroundColor" % (sj, i)))
            a, n = (t.js("DB.cell(%s, %d, %d)" % (sj, i, c)) for c in (j, k))
            im = grab(t, a)
            rest, rn = median(im, bar_end(a) + 4, a['w'] - 4), median(grab(t, n), 6, n['w'] - 6)
            ground = rgb(PAPER) if pasted else row
            if near(row, (255, 255, 255), 3): return 'the painted row prints white: nothing to tell its colour from', ''
            # the number keeps the rule's colour (printfix), chosen for the row's fill, not for a bar: not measured here
            washed = theme in DARK and (pasted or '--pnb-hl-' in style)
            wrong = on_bar(im, a, paper_wash(rgb(a['bar']), ground) if washed else rgb(a['bar']), 'its bar', text=False)
            if rest is None or not near(rest, ground, 3): wrong.append('behind its bar the cell prints %s; want %s' % (rest, ground))
            if rn is None or not near(rn, ground, 3): wrong.append('its plain neighbour prints %s; want %s' % (rn, ground))
            return '; '.join(wrong), 'row %s, rest %s, neighbour %s' % (row, rest, rn)
        finally: t.close()
    return f


HEATPICK = r"""(function (sel, lim, least) {
  // the heatmap row in view with the deepest paper colour and a data bar wide enough to measure: its bar column and a plain
  // neighbour (the page never scrolls: a cell's clip is taken in page coordinates)
  var rows = document.querySelector(sel).tBodies[0].rows, best = null;
  for (var i = 0; i < rows.length; i++) {
    var m = /--pnb-paper:\s*#([0-9a-f]{6})/i.exec(rows[i].getAttribute('style') || '');
    if (!m) continue;
    for (var j = 1; j < rows[i].cells.length; j++) {
      var mb = /transparent ([\d.]+)%/.exec(rows[i].cells[j].getAttribute('style') || '');
      if (!mb || +mb[1] > lim || +mb[1] < least) continue;
      var k = j + 1 < rows[i].cells.length && !/gradient/.test(rows[i].cells[j + 1].getAttribute('style') || '') ? j + 1 : j - 1;
      var r = rows[i].getBoundingClientRect(), ra = rows[i].cells[j].getBoundingClientRect(), rn = rows[i].cells[k].getBoundingClientRect();
      if (r.top < 110 || r.bottom > innerHeight - 150 || Math.max(ra.right, rn.right) > innerWidth - 4) break;
      var h = m[1], sum = parseInt(h.slice(0, 2), 16) + parseInt(h.slice(2, 4), 16) + parseInt(h.slice(4, 6), 16);
      if (!best || sum < best[3]) best = [i, j, k, sum];
      break;
    }
  }
  return best && best.slice(0, 3);
})"""


def heat_row(theme):
    def f():
        t, sel = page(theme, 'flat', state={'reportSnippet': HEATSNIP})
        try:
            sj = json.dumps(sel)
            t.call('Emulation.setEmulatedMedia', {'media': 'print'})
            t.js("(function () { window.scrollTo(0, 0); return new Promise(function (r) { setTimeout(r, 300); }); })()")
            move(t, 3, 3)
            p = t.js(HEATPICK + '(%s, 80, 12)' % sj)
            if not p: return 'no heatmap row in view with its paper colour and a data bar to measure', ''
            i, j, k = p
            if t.js('window.scrollY') != 0: return 'the page scrolled: its cells cannot be grabbed where they are', ''
            row = rgb(t.js("getComputedStyle(document.querySelector(%s).tBodies[0].rows[%d]).backgroundColor" % (sj, i)))
            ink = rgb(t.js("getComputedStyle(document.querySelector(%s).tBodies[0].rows[%d].cells[%d]).color" % (sj, i, j)))
            a, n = (t.js("DB.cell(%s, %d, %d)" % (sj, i, c)) for c in (j, k))
            im = grab(t, a)
            rest, rn = median(im, bar_end(a) + 4, a['w'] - 4), median(grab(t, n), 6, n['w'] - 6)
            if near(row, (255, 255, 255), 24): return 'the deepest heatmap row prints %s: too near white to tell its wash from white' % (row,), ''
            want = paper_wash(rgb(a['bar']), row)
            # the ink is heatprint's, chosen for the row's paper colour: reported, not held to 4.5:1 over the bar
            wrong = on_bar(im, a, want, 'its bar', text=False)
            if rest is None or not near(rest, row, 3): wrong.append('behind its bar the cell prints %s; want the row\'s paper colour %s' % (rest, row))
            if rn is None or not near(rn, row, 3): wrong.append('its plain neighbour prints %s; want %s' % (rn, row))
            return '; '.join(wrong), 'row %s, rest %s, neighbour %s; ink %s on its bar %.2f:1 (unwashed %.2f:1)' % (
                row, rest, rn, ink, contrast(ink, want), contrast(ink, rgb(a['bar'])))
        finally: t.close()
    return f


def pdf_wash(theme):
    def f():
        t, sel = page(theme, 'flat')
        try:
            t.js("document.querySelector(%s).tBodies[0].rows[5].classList.add('pnb-scratch-row')" % json.dumps(sel))
            pdf = base64.b64decode(t.call('Page.printToPDF', {'printBackground': False})['data'])
        finally: t.close()
        got, bars_, washes = paper(pdf)
        def cover(w, b):
            ix, iy = min(w[2], b[2]) - max(w[0], b[0]), min(w[3], b[3]) - max(w[1], b[1])
            return max(0, ix) * max(0, iy) / max(1e-6, (b[2] - b[0]) * (b[3] - b[1]))
        washed = tinted = 0
        for b in bars_:
            ok = [w for w in washes if cover(w[2], b) >= 0.9 and abs(w[1] - 0.4) <= 0.02 and w[0] in ((255, 255, 255), (251, 239, 201))]
            washed += bool(ok); tinted += any(w[0] == (251, 239, 201) for w in ok)
        seen = '%d bars, %d washed (%d by the tint); see-through fills %s' % (len(bars_), washed, tinted, sorted(set((w[0], round(w[1], 2)) for w in washes)))
        if len(bars_) < 10: return 'only %d bars in the PDF: %s' % (len(bars_), seen), ''
        if theme not in DARK: return ('a light theme washes its bars on paper: ' + seen) if washed else '', seen
        wrong = []
        if washed != len(bars_): wrong.append('%d of %d bars print unwashed' % (len(bars_) - washed, len(bars_)))
        if not tinted: wrong.append("the pasted row's bars are not washed with its tint")
        return '; '.join(wrong) + (' (%s)' % seen if wrong else ''), seen
    return f


check('W-band-midnight')(band(MIDNIGHT))
check('W-band-default')(band('theme-default'))
check('W-row-midnight')(painted_row(MIDNIGHT, HLROW))
check('W-row-default')(painted_row('theme-default', HLROW))
check('W-row-custom')(painted_row(MIDNIGHT, OWNROW))
check('W-row-pasted')(painted_row(MIDNIGHT, OWNROW, pasted=True))
check('W-heat-midnight')(heat_row(MIDNIGHT))
check('W-heat-matrix')(heat_row('theme-matrix'))
check('W-pdf-midnight')(pdf_wash(MIDNIGHT))
check('W-pdf-amber')(pdf_wash(AMBER))
check('W-pdf-default')(pdf_wash('theme-default'))

# what each mutant takes out of css\main.css, and the checks that must turn red without it
MUTANTS = collections.OrderedDict([
    ('chalkbar', ('    background-attachment: scroll;\n    background-size: auto;\n    background-position: 0 0;\n', '', ['B-chalk-flat', 'B-chalk-grouped', 'B-chalk-pivot'])),
    ('amberbar', ('    background-attachment: scroll;   /* (2026-12-09, barfix) a picture of its own, a data bar written inline, measures against its cell, not the window */\n', '',
                  ['B-amber-flat', 'B-amber-grouped', 'B-amber-pivot'])),
    ('hoverflat', (re.compile(r'#resultsTable tbody tr:hover:not\(\.hover-disabled\) td\[style\*="background-image"\][^{]*\{[^}]*\}\n'), '',
                   ['H-midnight', 'H-default', 'H-blueprint', 'H-terminal', 'H-grouped', 'H-big'])),
    ('hoverpivot', (re.compile(r'#pivotResultTable tbody tr:hover:not\(\.hover-disabled\) td\[style\*="background-image"\][^{]*\{\n    background-color: var\(--row-hover, #FFFACD\);\n[^}]*\}\n'), '', ['H-pivot'])),   # (2026-12-28, faultfix4) whatever else the rule says (rowlinks gave it a second line); its colour tells it from the one of Graphite & Brass
    ('brass', (re.compile(r'\.theme-graphite-brass :is\(#resultsTable, #groupedResultsContainer\) tbody tr:hover[^{]*\{[^}]*\}\n'), '', ['H-graphite-brass', 'H-pivot-brass'])),
    ('amberwash', (re.compile(r'body\.theme-terminal :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row > td, td\[data-pnb-scratch\]\):where[^{]*\{[^}]*\}\n'), '',
                   ['P-amber-flat', 'P-amber-grouped', 'P-amber-pivot', 'P-amber-big'])),
    ('amberpin', (re.compile(r'body\.theme-terminal\.pnb-big-table :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row[^{]*\{[^}]*\}\n'), '', ['N-amber'])),
    ('amberfill', (re.compile(r'body\.theme-terminal :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row > td, td\[data-pnb-scratch\]\)\[style[^{]*\{[^}]*\}\n'), '', ['P-fill-amber'])),
    ('chalkwash', (re.compile(r'body\.theme-blueprint(?::not\(\.pnb-no-watermark\))?:where\(:not\(\.pnb-big-table\)\) :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row[^{]*\{[^}]*\}\n'), '',
                   ['P-chalk-flat', 'P-chalk-grouped', 'P-chalk-pivot', 'P-chalk-nowater'])),
    ('chalkwater', (re.compile(r'body\.theme-blueprint:not\(\.pnb-no-watermark\):where\(:not\(\.pnb-big-table\)\) :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row[^{]*\{[^}]*\}\n'), '', ['P-chalk-flat'])),
    ('chalkfill', (re.compile(r'body\.theme-blueprint :is\([^)]*\) tbody :is\(tr\.pnb-scratch-row > td, td\[data-pnb-scratch\]\)\[style[^{]*\{[^}]*\}\n'), '', ['P-fill-chalk', 'P-fill-chalk-big'])),
    # (barfix2) the tint behind a pasted row's bar
    ('tint', (re.compile(r':where\(#resultsTable tbody tr\.pnb-scratch-row > td, [^{]*\{\n    background-color: rgba\(240, 180, 0, 0\.18\);\n\}\n'), '',
              ['T-' + _th[6:] for _th in THEMES] + ['T-grouped', 'T-pivot', 'T-big', 'T-big-amber'])),
    ('tintwhere', (':where(#resultsTable tbody tr.pnb-scratch-row > td, #groupedResultsContainer tr.pnb-scratch-row > td, #pivotResultTable td[data-pnb-scratch], tr.pnb-scratch-row.pnb-drill-sc > td):where(',
                   ':is(#resultsTable tbody tr.pnb-scratch-row > td, #groupedResultsContainer tr.pnb-scratch-row > td, #pivotResultTable td[data-pnb-scratch], tr.pnb-scratch-row.pnb-drill-sc > td):where(',
                   ['F-frozen'])),
    ('tinthover', (re.compile(r'#resultsTable tbody tr\.pnb-scratch-row:hover[^{]*\{\n    background-color: color-mix\(in srgb, var\(--row-hover, #F0E68C\) 82%, rgb\(240, 180, 0\)\);\n\}\n'), '',
                   ['U-midnight', 'U-default', 'U-blueprint', 'U-terminal', 'U-grouped', 'U-big', 'F-frozen-hover'])),
    ('tintpivot', (re.compile(r'#pivotResultTable tbody tr:hover:not\(\.hover-disabled\) td\[data-pnb-scratch\][^{]*\{\n    background-color: color-mix\(in srgb, var\(--row-hover, #FFFACD\) 82%, rgb\(240, 180, 0\)\);\n\}\n'), '',
                   ['U-pivot'])),
    ('tintbrass', (re.compile(r'\.theme-graphite-brass :is\(#resultsTable, #groupedResultsContainer\) tbody tr\.pnb-scratch-row:hover[^{]*\{\n    background-color: color-mix\(in srgb, var\(--bg-surface, #1e2228\) 82%, rgb\(240, 180, 0\)\);\n\}\n'), '',
                   ['U-brass', 'U-pivot-brass'])),
    # (barfix3) a pasted row on paper
    ('printplain', (re.compile(r'((?:tr\.pnb-scratch-row > td|td\[data-pnb-scratch\]):not\(#pnb-print\):not\(#pnb-print-2\)):not\(\[style\*="background-color"\]\):not\(\[style\*="background-image"\]\)'), r'\1',
                    ['R-' + _th[6:] for _th in THEMES] + ['R-grouped', 'R-pivot', 'R-big', 'R-big-amber', 'R-both'])),
    ('printbar', (re.compile(r'(?:    [^\n]*:not\(#pnb-print-2\)\[style\*="background-image"\]:not\(\[style\*="background-color"\]\)(?:,| \{)\n){3}        background-color: #fbefc9 !important;\n(?:        --pnb-print-ground: [^\n]*\n)?        -webkit-print-color-adjust: exact; print-color-adjust: exact;\n    \}\n'), '',
                  ['R-' + _th[6:] for _th in THEMES] + ['R-grouped', 'R-pivot', 'R-big', 'R-big-amber'])),
    ('printboth', (re.compile(r'(:not\(#pnb-print-2\)\[style\*="background-image"\]):not\(\[style\*="background-color"\]\)'), r'\1', ['R-both'])),
    # (barfix4) the rest of a bar's cell on paper
    ('printground', (re.compile(r'    td:not\(#pnb-print\):not\(#pnb-print-2\)\[style\*="background-image"\]:not\(\[style\*="background-color"\]\) \{\n        background-color: #fff !important;\n    \}\n'), '',
                     ['R-' + _th[6:] for _th in THEMES] + ['R-grouped', 'R-big', 'R-big-amber', 'R-pdf-midnight', 'R-pdf-amber'])),
    # (barfix5) a dark theme's bars washed on paper, with their ground; a painted row's bar cell
    ('printwash', (re.compile(r'    body\.is-dark td:not\(#pnb-print\):not\(#pnb-print-2\)\[style\*="background-image"\]:not\(\[style\*="background-color"\]\) \{\n        box-shadow: inset [^\n]*\n    \}\n'), '',
                   ['R-' + _th[6:] for _th in THEMES if _th in DARK] + ['R-grouped', 'R-pivot', 'R-big', 'R-big-amber', 'W-band-midnight', 'W-row-midnight', 'W-row-pasted', 'W-pdf-midnight', 'W-pdf-amber'])),
    ('washtint', ("        --pnb-print-ground: #fbefc9;  /* (barfix5) the colour a dark theme's data bar is washed with, below */\n", '',
                  ['R-' + _th[6:] for _th in THEMES if _th in DARK] + ['R-grouped', 'R-pivot', 'R-big', 'R-big-amber', 'W-row-pasted', 'W-pdf-midnight', 'W-pdf-amber'])),
    ('washband', ("        --pnb-print-ground: #eee;     /* (barfix5) the colour a dark theme's data bar is washed with, below */\n", '', ['W-band-midnight'])),
    ('rowhole', (re.compile(r'    tr\[style\*="background"\] > td:not\(#pnb-print\):not\(#pnb-print-2\)\[style\*="background-image"\]:not\(\[style\*="background-color"\]\) \{\n        background-color: transparent !important;\n    \}\n'), '',
                 ['W-row-midnight', 'W-row-default', 'W-row-custom'])),
    ('rowkeep', (re.compile(r'    body\.is-dark tr\[style\*="background"\][^{]*\{\n        box-shadow: none !important;\n    \}\n'), '', ['W-row-custom'])),
    ('rowpasted', (':not(.pnb-scratch-row):not([style*="--pnb-paper:"]) > td', ':not([style*="--pnb-paper:"]) > td', ['W-row-pasted'])),
    ('rowheat', ('    tr[style*="--pnb-paper:"] { --pnb-print-ground: var(--pnb-paper); }\n', '', ['W-heat-midnight', 'W-heat-matrix'])),
    ('rowheatnone', (':not(.pnb-scratch-row):not([style*="--pnb-paper:"]) > td', ':not(.pnb-scratch-row) > td', ['W-heat-midnight', 'W-heat-matrix'])),
    ('rowhl', (re.compile(r'    tr\[style\*="--pnb-hl-[a-z]+"\] \{ --pnb-print-ground: var\(--pnb-hl-[a-z]+\); \}\n'), '', ['W-row-midnight'])),
    ('rowhlnone', ('tr[style*="background"]:not([style*="--pnb-hl-"]):not(.pnb-scratch-row)', 'tr[style*="background"]:not(.pnb-scratch-row)', ['W-row-midnight'])),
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


def mutate(css, how):
    a, b = how[0], how[1]
    if isinstance(a, str):
        if css.count(a) != 1: raise SystemExit('mutant text found %d times: %r' % (css.count(a), a[:90]))
        return css.replace(a, b)
    if len(a.findall(css)) < 1: raise SystemExit('mutant pattern found nowhere: %s' % a.pattern[:90])
    return a.sub(b, css)


t_all = time.time()
names = [n for n in CHECKS if not only or n in only.split(',')]
if only and len(names) != len(only.split(',')): raise SystemExit('no such check: %s' % ', '.join(set(only.split(',')) - set(CHECKS)))
with Rig(app, keep=keep) as rig:
    rig_ref[0] = rig
    if all_mutants or one_mutant:
        css = rig.read('css/main.css').replace('\r\n', '\n')
        todo = [m for m in MUTANTS if all_mutants or m in one_mutant.split(',')]
        missed = []
        for m in todo:
            rig.put('main.css', mutate(css, MUTANTS[m]))
            print('--- mutant %s' % m, flush=True)
            res = run(MUTANTS[m][2])
            green = [k for k, v in res.items() if not v]
            if green: missed.append('%s left %s green' % (m, ', '.join(green)))
        rig.put('main.css', css)
        print('MUTANTS %d, caught %d%s' % (len(todo), len(todo) - len(missed), ('; ' + '; '.join(missed)) if missed else ''))
        sys.exit(1 if missed else 0)
    res = run(names)
bad = [k for k, v in res.items() if v]
print('PASS %d FAIL %d  (%.0fs)%s' % (len(res) - len(bad), len(bad), time.time() - t_all, ('  ' + ', '.join(bad)) if bad else ''))
sys.exit(1 if bad else 0)
