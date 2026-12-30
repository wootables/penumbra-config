# The report list (Ctrl+O, and repository.php): which row the keys work on (2026-12-29, listframe). js/penumbra_repository.js + css/penumbra_repository.css, in index.php's own shell for the list.
# Until that day the arrows in the search box moved a selection hardly anybody could see (its fill differed from the rows beside it by 1.03:1 to 1.25:1 on all themes but one), a row with the focus had one
# line above it and one below, as the box cut off the rest, and on the way up the row went under the pinned headings. Real keys and a real mouse; the frame is looked at in pictures.
#   py -3 run.py [--app DIR] [--only look,who,sight,press,lines,words,contrast] [--lanes 3] [--firefox] [--mutants [a,b]]        (without --app: what is live)
# look      22 themes: all four sides of the frame, whole, 2px, at least 3:1 on the row, with and without the pointer on it: the selected row while the search box has the focus, a row the arrows are in, a row
#           reached with Tab, in Manage Mode, a deleted row; the first and the last row; the thick line at the left of the selected row, and of no other
# who       which row has the frame and which the line, through opening, arrows, typing, a click, Tab, Space, the box again: never two frames, none after a click of the mouse
# sight     up through the list with the arrows (from the box, on the rows) and with Shift+Tab: the row stands whole between the headings and the lower edge, moved no further than that takes; in the dialog, as a page
#           of its own, in Manage Mode, Compact, Easy Read, on a phone, at 200 %
# press     a row half under the headings: it stays where it is while the button is down, and is under the pointer still when it has come out
# lines     (2026-12-29, listlines) 22 themes, with and without Manage Mode: the lines between the cells, between the headings and under them, as the browser has them and on the screen. On the ten dark themes
#           without lines of their own they were #ddd, about as bright as the text (11:1 to 14:1); now they are the soft grid of the reports' own tables. On all others they are what every table there has
# words     (listlines) 22 themes: every word and icon a row can hold (all of the list's columns, Manage Mode, deleted rows, a search without a match), at rest, under the pointer, selected, both: 4.5:1, icons
#           3:1; the quiet ones are still quieter than the title; all of it as before when the row is left. On Graphite & Brass they had 1.2:1 under the pointer. What is known and left: weak(). Since heartink (2026-12-29) also the hearts and the editors' names, at rest too
# contrast  Windows High Contrast (Edge): the frame in the system's colors, nothing of the theme's in the selected row, with the pointer on it neither
import collections, concurrent.futures as cf, json, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.stdout.reconfigure(encoding='utf-8'); sys.dont_write_bytecode = True
import rlist, window
from table import lum
from PIL import Image, ImageChops
a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only, lanes = opt('--app', opt('--dir', window.LIVE)), opt('--only'), int(opt('--lanes', '3')); app = app if app.startswith('\\\\') else os.path.abspath(app); KIND = 'firefox' if '--firefox' in a else 'edge'
ct = lambda p, q: (max(lum(p), lum(q)) + .05) / (min(lum(p), lum(q)) + .05); far = lambda p, q: max(abs(p[i] - q[i]) for i in range(3)); AWAY = (4, 4)
BOX = '(document.getElementById("reportFilterInput").focus(), 1)'; FOCUS = '(rows()[%d].focus({ preventScroll: true }), 1)'; hexa = lambda p: '#%02x%02x%02x' % tuple(p)

def differ(x, y):   # how far every pixel of one picture is from that of the other (or from one color): a byte each
    r, g, b = ImageChops.difference(x, y if isinstance(y, Image.Image) else Image.new('RGB', x.size, tuple(y))).split(); return ImageChops.lighter(ImageChops.lighter(r, g), b).tobytes()
def sides(on, off, r, k=8):   # the frame's sides, from a picture with it and one without: how much of each is there, 2px thick, and its contrast with the row inside of it
    W, H = on.size; p, new = on.load(), differ(on, off); l, t, rr, b = (int(round(v)) for v in r); some = sorted(p[i % W, i // W] for i in range(0, W * H, 3) if new[i] > 24)
    if not some: return dict.fromkeys(('top', 'bottom', 'left', 'right'), (0, 0)), None
    ink = some[len(some) // 2]; off_ink = differ(on, ink); out = {}
    for s, first, step, hor, lo, hi in (('top', t, 1, 1, l, rr), ('bottom', b - 1, -1, 1, l, rr), ('left', l, 1, 0, t, b), ('right', rr - 1, -1, 0, t, b)):
        n, cs = 0, collections.Counter(); at = [first + step * k for k in range(-1, 8 if hor else 11)]; at = [z for z in at if 0 <= z < (H if hor else W)]
        for c in range(max(0, lo + k), min(W if hor else H, hi - k)):
            ok = [off_ink[z * W + c if hor else c * W + z] <= 40 for z in at]; i = next((i for i in range(len(ok) - 1) if ok[i] and ok[i + 1]), None)
            if i is None: continue
            while i < len(ok) and ok[i]: i += 1
            z = at[min(i, len(at) - 1)] if hor else at[-1]; n += 1; cs[p[(c, z) if hor else (z, c)]] += 1   # (at the sides past the thick line, and the edge of Manage Mode's band)
        cs = sorted((ct(ink, q), m) for q, m in cs.items()); mid = 0
        for c, m in cs:
            mid += m
            if 2 * mid >= n: break
        out[s] = (round(100 * n / max(1, hi - lo - 2 * k)), round(c, 1) if n else 0)
    return out, ink
def pictures(b, key):   # the row, with its frame and without, and where it stands in them
    b.ev('settled()'); time.sleep(.03); w = b.ev('where()'); r, c = w[key], w['box']; x, y = max(0, int(r[0]) - 6), int(r[1]) - 6; clip = (x, y, int(min(r[2], c[2])) + 6 - x, int(r[3]) + 6 - y)
    on = rlist.photo(b, clip); b.ev('(document.documentElement.classList.add("no-frame"), settled())'); off = rlist.photo(b, clip); b.ev('(document.documentElement.classList.remove("no-frame"), 1)')
    return on, off, [r[0] - x, r[1] - y, min(r[2], c[2]) - x, r[3] - y], r[2] > c[2] + 1
def framed(b, key, name, res, k=8):
    on, off, r, more = pictures(b, key); f, ink = sides(on, off, r, k)
    if more:   # the table is wider than its box: the right side stands at its far end
        b.ev('(box().scrollLeft = 99999, 1)'); f['right'] = sides(*pictures(b, key)[:3], k)[0]['right']; b.ev('(box().scrollLeft = 0, 1)')
    for s, (n, c) in f.items(): res.append(('%s: %s' % (name, s), n >= 99 and c >= 3, '%d %% of it is there, %.1f:1 on the row' % (n, c)))
    return off, r, ink
def heart(b): return b.ev('(function () { var t = document.querySelector("#serverReportListTable tbody tr.selected"), q = t.querySelector("td[data-col=FAV]").getBoundingClientRect(); return q.left + t.querySelector("td[data-col=FAV]").clientLeft - t.getBoundingClientRect().left; })()')   # where the heart's cell begins in the selected row, after its own line
def line(b, off, r, key, name, res):   # the thick line at the left of the heart's cell of the selected row, in the picture without the frame
    d = heart(b)
    p, y, x = off.load(), int((r[1] + r[3]) / 2) + 12, int(round(r[0] + d)); y = min(y, int(r[3]) - 4); row = [p[x + k, y] for k in range(9)]; n = next((k for k in range(9) if far(row[k], row[1]) > 40), 9)
    res.append((name + ': the line at the left', n == 4 and ct(row[1], row[7]) >= 3, '%dpx %s, %.1f:1 on %s' % (n, hexa(row[1]), ct(row[1], row[7]), hexa(row[7]))))
def pointer(b, key):
    r = b.ev('where()'); q = r[key]; b.move(int(min(q[2], r['box'][2])) - 90, int((q[1] + q[3]) / 2))
STYLE = '(function () { var s = document.createElement("style"); s.textContent = ".no-frame #openReportListLightbox #serverReportListTable tbody tr { outline-style: none !important; }"; document.head.appendChild(s); return 1; })()'

def look(L, themes, page='p.html', states=None):
    res = []; b = L.open('', 1900, 720, page); want = lambda s: not states or s in states
    try:
        b.ev(STYLE); [b.key('ArrowDown') for _ in range(3)]
        for th in themes:
            b.ev('setTheme(%s)' % json.dumps(th)); b.move(*AWAY); time.sleep(.2)
            for where, key, go in (('the box', 'sel', BOX), ('the arrows', 'foc', FOCUS % 1), ('Tab', 'foc', FOCUS % 5)):
                b.ev(go)
                if where == 'the arrows': b.key('ArrowDown')
                for hov in (0, 1):
                    name = '%s, %s%s' % (th, where, ', pointer on it' if hov else '')
                    if not want(where + (', pointer' if hov else '')): continue
                    if hov: pointer(b, key)
                    off, r, ink = framed(b, key, name, res)
                    if where != 'Tab': line(b, off, r, key, name, res)
                b.move(*AWAY)
        if want('manage') or want('deleted') or want('deleted, pointer'):
            b.ev('manage(true)')
            for th in themes:
                b.ev('setTheme(%s)' % json.dumps(th)); b.ev(BOX); b.ev('(box().scrollTop = 0, 1)'); time.sleep(.2)
                if want('manage'): off, r, ink = framed(b, 'sel', th + ', Manage Mode', res); line(b, off, r, 'sel', th + ', Manage Mode', res)
                b.ev('(function () { var d = document.querySelectorAll("#serverReportListTable tr.sr-row-deleted")[1]; d.scrollIntoView({ block: "center" }); d.focus({ preventScroll: true }); return 1; })()')
                for hov in (0, 1):
                    if not want('deleted' + (', pointer' if hov else '')): continue
                    if hov: pointer(b, 'foc')
                    framed(b, 'foc', '%s, a deleted row%s' % (th, ', pointer on it' if hov else ''), res)
                b.move(*AWAY)
        e = b.ev('ERR'); res.append(('no error on the page', e == [], str(e)[:200]))
    finally: L.back(b)
    return res
def ends(L, page='p.html'):   # the first row, under the headings, and the last one; in Manage Mode too, where the band's own frame ends in it
    res = []; b = L.open('', 1900, 720, page)
    try:
        b.ev(STYLE); b.move(*AWAY)
        for th in ('default', 'terminal', 'graphite-brass'):
            for man in (0, 1):
                b.ev('manage(%s)' % ('true' if man else 'false')); b.ev('setTheme(%s)' % json.dumps(th)); b.ev('(rows()[2].focus(), 1)'); time.sleep(.2)
                for k in ('Home', 'End'): b.key(k); framed(b, 'foc', '%s%s, the %s row' % (th, ', Manage Mode' if man else '', 'first' if k == 'Home' else 'last'), res, 13)   # (the dialog's round corner cuts the last one's)
                if man: b.ev('(rows()[rows().length - 1].focus(), 1)'); framed(b, 'foc', '%s, the last deleted row' % th, res, 13)
    finally: L.back(b)
    return res

MARKS = '''(function () { var f = [], l = [], c = [], all = rows(); all.forEach(function (r, i) { var s = getComputedStyle(r), h = r.querySelector('td[data-col="FAV"]'); if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) f.push(i);
  if (h && / 4px 0px 0px 0px inset|inset 4px 0/.test(' ' + getComputedStyle(h).boxShadow)) l.push(i); if (r.classList.contains('selected')) c.push(i); }); return [f, l, c]; })()'''
def who(L, q='', page='p.html'):
    res = []; b = L.open(q, 1700, 720, page); mid = lambda i: b.ev('(function () { var r = rows()[%d].getBoundingClientRect(), c = box().getBoundingClientRect(); return [Math.min(r.right, c.right) - 90, (r.top + r.bottom) / 2]; })()' % i)
    def says(name, frame, ln):
        b.ev('settled()'); f, l, c = b.ev(MARKS); res.append(('%s%s' % ('own page, ' if q else '', name), f == frame and l == ln and c == ln, 'frame %s, line %s, selected %s; not %s, %s' % (f, l, c, frame, ln)))
    click = lambda at: (b.click(int(at[0]), int(at[1])), b.move(*AWAY)); into = lambda: click(b.ev('(function () { var r = document.getElementById("reportFilterInput").getBoundingClientRect(); return [r.left + 160, (r.top + r.bottom) / 2]; })()'))
    try:
        b.move(*AWAY); says('just opened', [], []); b.key('ArrowDown'); says('Down in the box', [0], [0]); b.key('ArrowDown'); b.key('ArrowDown'); b.key('ArrowUp'); says('Down, Down, Up', [1], [1]); b.key('ArrowUp'); b.key('ArrowUp'); says('Up from the first row: the last one', [39], [39])
        b.key('ArrowDown'); b.key('ArrowDown'); b.key('ArrowDown'); b.type('awards'); time.sleep(1); n = b.ev('rows().length'); ids = b.ev('rows().map(function (r) { return r.getAttribute("data-report-id"); })')
        res.append(('typing: the list is searched', 3 < n < 20, '%s rows' % n)); b.key('ArrowDown'); b.key('ArrowDown'); b.ev('settled()'); f, l, c = b.ev(MARKS); res.append(('typing, then the arrows', len(f) == 1 and f == l == c, str((f, l, c)))); was = ids[c[0]] if c else None
        [b.key('Backspace') for _ in range(6)]; time.sleep(1); at = b.ev('rows().map(function (r) { return r.getAttribute("data-report-id"); }).indexOf(%s)' % json.dumps(was)); says('the whole list again: the same report', [at], [at])
        b.key('Tab'); b.ev('settled()'); on = b.ev('where()')['on']; f, l, c = b.ev(MARKS); res.append(('Tab out of the box (to %s): no frame, the line stays' % on, on != 'reportFilterInput' and f == [] and l == [at], str((f, l, c)))); into(); says('a click into the box', [at], [at])
        b.ev('(box().scrollTop = 0, 1)'); click(mid(4)); says('a click on a row', [], [4]); b.key('ArrowDown'); says('Down on that row', [5], [5]); b.key('ArrowUp'); says('Up again', [4], [4]); click(mid(2)); says('a click on another row', [], [2])
        for _ in range(4):
            b.key('Tab')
            if b.ev('where().foci') == 3 and b.ev('document.activeElement.tagName') == 'TR': break
        says('Tab to the next row', [3], [2]); b.key(' '); says('Space there', [3], [3]); into(); says('the box again', [3], [3]); b.ev('(document.activeElement.blur(), 1)'); says('the focus nowhere', [], [3])
        # a browser that does not know :focus-visible (Safari before 15.4) throws when it is asked for it
        b.ev('(function () { var m = Element.prototype.matches; Element.prototype.matches = function (s) { if (/focus-visible/.test(s)) throw new SyntaxError("not known here: " + s); return m.apply(this, arguments); }; return 1; })()')
        b.ev('(rows()[6].focus(), 1)'); b.key('ArrowDown'); w = b.ev('[rows().indexOf(document.activeElement), rows().findIndex(function (r) { return r.classList.contains("selected"); })]'); res.append(('a browser without :focus-visible: the arrows work', w == [7, 7], str(w)))
        e = b.ev('ERR'); res.append(('no error on the page', e == [], str(e)[:200]))
    finally: L.back(b)
    return res

SHAPES = {'dialog': ('', 1500, 640, 0, ''), 'Manage Mode': ('', 1500, 700, 1, ''), 'own page': ('page=1', 1500, 700, 0, ''), 'own page, Manage Mode': ('page=1', 1500, 700, 1, ''), 'Compact': ('', 1500, 640, 0, 'compact'), 'Easy Read': ('', 1500, 640, 0, 'easy-read'), 'Easy Read, Manage Mode': ('', 1500, 760, 1, 'easy-read'),
          'phone': ('', 390, 760, 0, ''), '200 %': ('', 760, 420, 0, '')}
def shape(L, name, page):
    q, w, h, man, dens = SHAPES[name]; b = L.open(q, w, h, page); b.move(*AWAY); b.ev('setTheme("terminal")')
    if dens: b.ev('density(%s)' % json.dumps(dens))
    if man: assert b.ev('manage(true)') is True
    b.ev(BOX); time.sleep(.2); return b
def sight(L, name, ways=('the box', 'the rows', 'Shift+Tab'), page='p.html'):   # from a row in the middle, brought to the edge it is to go over: every step then has to move the list
    res = []; b = shape(L, name, page); edge = lambda i, low: b.ev('(function () { var c = box(), z = pnbZoomOf(c), w = where(), r = rows()[%d].getBoundingClientRect(); c.scrollTop += (%s) / z; return 1; })()' % (i, 'r.bottom - w.box[3]' if low else 'r.top - w.head'))
    try:
        for how in ways:
            key = 'sel' if how == 'the box' else 'foc'
            if how == 'the box': b.ev('(rows()[20].click(), 1)'); b.ev(BOX)
            else: b.ev(FOCUS % 20)
            for up in (0, 1) if how != 'Shift+Tab' else (1,):
                edge(b.ev('where().%s' % ('seli' if key == 'sel' else 'foci')), not up); hid, off, moved, n, last = [], [0], 0, 0, None
                for _ in range(7 if how != 'Shift+Tab' else 24):
                    t0 = b.ev('box().scrollTop'); b.key('Tab', shift=True) if how == 'Shift+Tab' else b.key('ArrowUp' if up else 'ArrowDown'); w = b.ev('where()'); r = w[key]
                    if not r: break
                    at = w['seli' if key == 'sel' else 'foci']; n += at != last; last = at; head, low = w['head'], w['box'][3]; past = head - r[1] if up else r[3] - low   # px of the row that are out of sight
                    if past > (.6 if up else 1.1) and r[3] - r[1] < low - head: hid.append('row %d: %.1f of %.0fpx' % (at, past, r[3] - r[1]))
                    if abs(w['top'] - t0) > .5: moved += 1; off.append(-past)
                    if how == 'Shift+Tab' and n > 6: break
                res.append(('%s, %s: %s' % (name, how, 'no row under the headings' if up else 'no row below the lower edge'), n > 5 and not hid, '%d rows, %d of them not whole: %s' % (n, len(hid), hid[:2])))
                res.append(('%s, %s: %s, no further than it takes' % (name, how, 'up' if up else 'down'), moved > 4 and max(off) < 2.5, 'moved %d times, at most %.1fpx too far' % (moved, max(off))))
        e = b.ev('ERR'); res.append(('no error on the page', e == [], str(e)[:200]))
    finally: L.back(b)
    return res
def press(L, name, page='p.html'):
    res = []; b = shape(L, name, page)
    try:
        for k in (12, 17):
            at = lambda: b.ev('(function () { var r = rows()[%d].getBoundingClientRect(); return [r.top, r.bottom, where().head, where().seli, r.left]; })()' % k)
            for _ in range(5):   # (a list that is drawn anew after a change of density may scroll back once: put it there again)
                b.ev('(function () { box().scrollTop = 0; var z = pnbZoomOf(box()); box().scrollTop = (rows()[%d].getBoundingClientRect().top - where().head + 16) / z; return 1; })()' % k); b.ev('rest()'); t = at()
                if 12 < t[2] - t[0] < 20: break
            x, y = int(t[4]) + 330 if SHAPES[name][1] > 800 else int(t[4]) + 200, int(t[2]) + 7; b.move(x, y); b.button(x, y, True); time.sleep(.08); d = at(); b.button(x, y, False); b.ev('rest()'); u = at()   # (the dialog may stand a little higher or lower with this report's details: measured from the headings)
            res.append(('%s: pressed, it stays' % name, 12 < t[2] - t[0] < 20 and abs(d[0] - t[0]) < .6, 'it was %.1fpx under the headings, pressed %.1fpx' % (t[2] - t[0], d[2] - d[0])))
            res.append(('%s: let go, it is whole and under the pointer' % name, u[3] == k and -.6 < u[0] - u[2] <= y - t[2] < u[1] - u[2], 'selected %s; it stands %.1f to %.1fpx below the headings, the pointer %.1f' % (u[3], u[0] - u[2], u[1] - u[2], y - t[2])))
    finally: L.back(b)
    return res
def contrast(L, dark, page='p.html'):   # Windows High Contrast
    res = []; b = L.open('', 1900, 720, page); sch = 'dark' if dark else 'light'
    try:
        for th in ('terminal', 'default'):
            b.call('Emulation.setEmulatedMedia', {'features': [{'name': 'forced-colors', 'value': 'none'}]}); b.ev('setTheme(%s)' % json.dumps(th)); b.ev(STYLE); b.move(*AWAY); own = b.ev('getComputedStyle(rows()[0]).getPropertyValue("--brand-text") || getComputedStyle(rows()[0]).getPropertyValue("--brand-primary")').strip(); own = tuple(int(own[i:i + 2], 16) for i in (1, 3, 5))
            b.media = True; b.call('Emulation.setEmulatedMedia', {'features': [{'name': 'forced-colors', 'value': 'active'}, {'name': 'prefers-color-scheme', 'value': sch}]}); b.ev(BOX); [b.key('ArrowDown') for _ in range(2)]; time.sleep(.2)
            for name, key in (('the box', 'sel'), ('Tab', 'foc')):
                if key == 'foc': b.ev(FOCUS % 6)
                off, r, ink = framed(b, key, '%s, %s, %s' % (sch, th, name), res); on = pictures(b, key)[0]
                if key == 'sel' and ink:   # inside the system's fill: at the row's very edge it would run into the row beside it
                    p, x, y = on.load(), int(round(r[0] + heart(b))), int(round(r[1])); up = sorted(ct(ink, p[x + 20 + 7 * i, y]) for i in range(60)); left = ct(ink, p[x, int((r[1] + r[3]) / 2)]); res.append(('%s, %s, %s: the fill goes round the frame' % (sch, th, name), min(up[30], left) >= 3, 'above it %.1f:1, at its left %.1f:1' % (up[30], left)))
                n = sum(d <= 24 for d in differ(on, own)); res.append(("%s, %s, %s: nothing in the theme's color" % (sch, th, name), n < 40, '%d pixels in %s' % (n, hexa(own))))
            on = pictures(b, 'sel')[0]; n = sum(d <= 24 for d in differ(on, own)); res.append(("%s, %s, the selected row without the focus: nothing in the theme's color" % (sch, th), n < 40, '%d pixels in %s' % (n, hexa(own))))
        for th in ('graphite-brass', 'light-sepia'):   # (of the themes with a fill of their own for the row under the pointer)
            b.ev('setTheme(%s)' % json.dumps(th)); b.move(*AWAY); b.ev('settled()'); W = 'words(document.querySelector("#serverReportListTable tr.selected"))'; was = b.ev(W); pointer(b, 'sel'); b.ev('settled()'); w = b.ev(W); inks = {v[1] for v in w.values()}; res.append(("%s, %s, the pointer on the selected row: every word and icon in the system's color, as without it" % (sch, th), len(w) > 4 and w == was and len(inks) == 1 and min(v[0] for v in w.values()) >= 4.5, '%s, without it %s' % (w, was)))
    finally: L.back(b)
    return res

OLDER = ('dark-blue', 'graphite-brass', 'wolfpack-dark')   # the dark themes with lines (and, but for the last, words on the row under the pointer) of their own
def lines(L, themes, page='p.html'):   # between the cells and under the headings: soft on the dark themes, the grid the reports' tables have there; on the others what they always were
    res = []; b = L.open('', 1700, 720, page)
    try:
        for man in (0, 1):
            if man: b.ev('manage(true)')
            for th in themes:
                b.ev('setTheme(%s)' % json.dumps(th)); b.move(*AWAY); b.ev('settled()'); name = th + ', Manage Mode' * man; dark = b.ev('document.body.classList.contains("is-dark")'); soft = dark and th not in OLDER
                v = b.ev('lines([rows()[4], rows()[5]].concat(%s))' % ('document.querySelector("#serverReportListTable tr.sr-row-deleted")' if man else '[]')); grid = v['grid']; want = {d: {grid if soft else v['any'][d][1]: v['n'][1]} for d in ('Left', 'Right', 'Bottom')}
                res.append((name + ': the lines of the cells', v['body'] == want and v['n'][1] > 17, '%s, not %s' % (v['body'], want)))
                h = v['head']; k = list(h['Left']); own = {v['any']['Left'][0]: v['n'][0]}; res.append((name + ': the lines between the headings', h['Left'] == h['Right'] and (len(k) == 1 and k[0] != grid and (k[0].endswith('/28') or th == 'amethyst') if soft else h['Left'] == own), str(h)))
                res.append((name + ': the line under the headings', h['Bottom'] == {grid if dark else 'eeeeee': v['n'][0]}, str(h['Bottom'])))
                if man: continue
                b.ev('(document.querySelectorAll("#serverReportListTable tr.selected").forEach(function (r) { r.classList.remove("selected"); }), box().scrollTop = 0, settled())')   # and what is on the screen
                at = b.ev('(function () { var R = function (e) { var q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); }, w = where().box; return { box: w.map(Math.round), head: [].map.call(document.getElementById("serverReportListTable").tHead.rows[0].cells, R), rows: [2, 4, 5].map(function (i) { return [].map.call(rows()[i].cells, R); }) }; })()')
                im = rlist.photo(b).load(); W = at['box'][2]; c = {'cells': [], 'headings': [], 'under': []}
                for row in at['rows']:
                    for q in row:
                        if q[2] < W - 6: c['cells'] += [ct(im[q[2] - 1, q[1] + 3], im[q[2] - 4, q[1] + 3]), ct(im[q[2], q[1] + 3], im[q[2] + 3, q[1] + 3])]
                        c['cells'].append(ct(im[q[0] + 4, q[3] - 1], im[q[0] + 4, q[3] - 4]))
                for q in at['head']:
                    if q[2] < W - 6: c['headings'] += [ct(im[q[2] - 1, q[1] + 5], im[q[2] - 4, q[1] + 5]), ct(im[q[2], q[1] + 5], im[q[2] + 3, q[1] + 5])]
                    c['under'] += [ct(im[q[0] + 4, q[3] - k], im[q[0] + 4, q[3] + 3]) for k in (1, 2)]
                for key, says, lo, hi in (('cells', 'the lines of the cells, on the screen', 1.15, 2.2),) + ((('headings', 'the lines between the headings, on the screen', 1.15, 2.6), ('under', 'the line under the headings, on the screen', 1.15, 2.2)) if dark else ()):
                    res.append(('%s: %s' % (name, says), len(c[key]) > 7 and min(c[key]) >= lo and max(c[key]) <= hi, '%.2f:1 to %.2f:1' % (min(c[key]), max(c[key]))))
        e = b.ev('ERR'); res.append(('no error on the page', e == [], str(e)[:200]))
    finally: L.back(b)
    return res
# what is known to be weak and was left: in weak(), the short ID on Neon Pulse, "id in use" on Folio
def words(L, themes, page='p.html', manage=(0, 1)):   # every word and icon of the row at hand; its quiet ones stay quieter than the others, and at rest they are what they were
    res = []; b = L.open(L.rich, 1900, 760, page); at = lambda i: b.ev('(function () { var r = rows()[%d], q = r.querySelector("td[data-col=TITLE]").getBoundingClientRect(); return [Math.round(q.left) + 200, Math.round(q.top) + 5]; })()' % i); alone = 'document.querySelectorAll("#serverReportListTable tr.selected").forEach(function (r) { r.classList.remove("selected"); })'
    def weak(th, dark, w):   # icons 3:1, words 4.5:1
        return ['%s %.2f' % (k, v[0]) for k, v in sorted(w.items()) if v[0] < (3 if k.endswith('icon') else 4.5) and not (k == 'SHORT_ID' and th == 'neon-pulse' and v[0] > 4) and not (k == 'SHORT_ID.sr-del-conflict' and th == 'light-sepia' and v[0] > 3.9)]
    try:
        for man in manage:
            if man: b.ev('manage(true)')
            for th in themes:
                b.ev('setTheme(%s)' % json.dumps(th)); b.move(*AWAY); b.ev('(%s, box().scrollTop = 0, box().scrollLeft = 0, settled())' % alone); name = th + ', Manage Mode' * man; dark = b.ev('document.body.classList.contains("is-dark")'); q = b.ev('quiet()'); seen = {}
                def read(st, i):
                    b.ev('settled()'); w = b.ev('words(rows()[%d])' % i); o = seen.setdefault(st, {}); [o.__setitem__(k, v) for k, v in w.items() if k not in o or v[0] < o[k][0]]; return w
                if man:   # a report, and two that are deleted (the second one's name is in use again)
                    gone = b.ev('(function () { var d = document.querySelectorAll("#serverReportListTable tr.sr-row-deleted"); d[0].scrollIntoView({ block: "center" }); return [rows().indexOf(d[0]), rows().indexOf(d[2])]; })()'); picks = gone + [gone[0] - 1]
                else: picks = [0, 1, 2]
                first = {i: read('rest', i) for i in picks}
                gray = {k: v[1] for k, v in seen['rest'].items() if re.search('subtitle|inactive|dormant|small|sr-status-active', k)}; res.append((name + ": at rest the quiet words are in the theme's gray", len(gray) > (0 if man else 5) and set(gray.values()) == {q}, '%s, the gray is %s' % (gray, q)))
                if not man:   # (2026-12-29, heartink)
                    r = seen['rest']; hearts = {k: v for k, v in r.items() if k.startswith('FAV')}; res.append((name + ': at rest the hearts can be seen', len(hearts) == 2 and min(v[0] for v in hearts.values()) >= 3, str(hearts)))
                    res.append((name + ": at rest the empty heart is quiet, the dark themes' as it was", (hearts['FAV.favorite-icon icon'][1] == 'cccccc') if dark else hearts['FAV.favorite-icon icon'][1] == q + '/80', '%s, the gray is %s' % (hearts, q)))
                    ink = b.ev('[].map.call(rows()[0].querySelectorAll("td[data-col=EDITORS] strong"), function (e) { return hexa(getComputedStyle(e).color); })'); res.append((name + ": at rest the editors' names can be read, the owner's in a color of its own", r['EDITORS.strong'][0] >= 4.5 and len(ink) == 2 and ink[0] != ink[1], '%s, %s' % (r['EDITORS.strong'], ink)))
                for i in picks:
                    p = at(i); b.move(*p); assert b.ev('rows()[%d].matches(":hover")' % i), (name, i, p); pair = [('under the pointer', read('under the pointer', i))]
                    if not man: b.click(*p); pair.append(('selected, under the pointer', read('selected, under the pointer', i))); b.move(*AWAY); assert b.ev('rows()[%d].classList.contains("selected")' % i); pair.append(('selected', read('selected', i)))
                    if i == 1 and not man:
                        for st, w in pair: x, y = w['TITLE'][0], w['TITLE.repo-title-subtitle'][0]; res.append(('%s, %s: the second line is quieter than the title' % (name, st), x - y > .3, '%.2f:1 and %.2f:1' % (y, x)))
                for st in seen:
                    if st == 'rest': continue
                    w = weak(th, dark, seen[st]); res.append(('%s, %s: every word can be read' % (name, st), len(seen[st]) > (8 if man else 40) and not w, '%d kinds; %s' % (len(seen[st]), w)))
                    if th in OLDER and not man: k = seen[st]['TASKS.task-badge.inactive']; res.append(('%s, %s: a badge on its own fill keeps its gray' % (name, st), k[1] == q, '%s, the gray is %s' % (k, q)))
                b.move(*AWAY); b.ev('(%s, settled())' % alone); now = b.ev('words(rows()[%d])' % picks[1]); old = {k: (first[picks[1]].get(k), v) for k, v in now.items() if first[picks[1]].get(k) != v}; res.append((name + ': all of it back when it is left', len(now) > 5 and not old, str(old)))
        if 0 in manage:   # a search that finds nothing
            b.ev('manage(false)'); b.ev('(async function () { $("#reportFilterInput").val("zzzz").trigger("input").trigger("keyup"); await until(function () { return document.querySelector("#serverReportListTable tr.sr-placeholder-row"); }, "the list does not say that nothing was found"); await rest0(); return 1; })()')
            for th in themes:
                b.ev('setTheme(%s)' % json.dumps(th)); p = b.ev('(function () { var q = document.querySelector("#serverReportListTable tr.sr-placeholder-row").getBoundingClientRect(); return [Math.round(q.left) + 60, Math.round((q.top + q.bottom) / 2)]; })()'); b.move(*p); b.ev('settled()'); v = b.ev('(function () { var r = document.querySelector("#serverReportListTable tr.sr-placeholder-row"); return [r.matches(":hover"), Object.values(words(r))[0]]; })()')
                res.append((th + ', a search without a match, under the pointer: it can be read', v[0] and v[1][0] >= 4.5, str(v)))
        e = b.ev('ERR'); res.append(('no error on the page', e == [], str(e)[:200]))
    finally: L.back(b)
    return res

PARTS = {'lines': lines, 'words': words, 'look': look, 'ends': ends, 'who': who, 'sight': sight, 'press': press, 'contrast': contrast}
def many(jobs, n):   # every job in a browser of its own, n at a time
    out = []; todo = list(jobs)
    def lane(_):
        while todo:
            try: j = todo.pop(0)
            except IndexError: return
            for again in (1, 0):
                try: out.append((j, PARTS[j[0]](L, *j[1], **j[2]), None)); break
                except Exception as e:   # (a browser that would not start, or went away: once more)
                    if not again: out.append((j, [], '%s: %s' % (type(e).__name__, str(e)[:300])))
    with cf.ThreadPoolExecutor(n) as ex: list(ex.map(lane, range(min(n, len(todo)))))
    return out
t0 = time.time(); L = rlist.Lab(app, KIND); T = L.names; EDGE = KIND == 'edge'
try:
    if '--mutants' in a:   # what: (the words that change, where to look, what has to be red there)
        SEL, FOC = '#serverReportListTable tbody tr:focus-visible {\n    outline: 2px solid var(--sr-row-ink) !important;\n    outline-offset: var(--sr-row-in, -2px) !important;\n}', '.pnb-dlg-head:has(#reportFilterInput:focus) ~ #serverReportLayout #serverReportListTable tbody tr.selected {'
        GO = "if (hid > 0) { box.scrollTop -= Math.ceil(hid / (window.pnbZoomOf ? window.pnbZoomOf(box) : 1)); }"
        GRID, HAND, GOLD, IDS = '.is-dark.registry-theme #serverReportListTable', '    --%s: color-mix(in srgb, var(--text-main, #222) %d%%, var(--sr-%s));\n', '    --accent-%s: var(--pnb-row-hover-text);\n', ' > td:is([data-col="SHORT_ID"], [data-col="STATUS"]) { --brand-text:'
        FAULTS = {
            'as-it-was': ({'css': [(SEL, '')]}, ('look', (['terminal'],), {'states': ['the arrows']}), r'^terminal, the arrows: (left|right)$'),
            'outside-the-row': ({'css': [('outline-offset: var(--sr-row-in, -2px) !important;', 'outline-offset: 1px !important;')]}, ('look', (['default'],), {'states': ['Tab']}), r'^default, Tab: left$'),
            'dimmed-over-it': ({'css': [('#serverReportListTable tbody tr.sr-row-deleted:focus-visible > td.sr-del-na { opacity: 1; }', '')]}, ('look', (['terminal'],), {'states': ['deleted']}), r'^terminal, a deleted row: bottom$'),
            'too-thin': ({'css': [('outline: 2px solid var(--sr-row-ink) !important;', 'outline: 1px solid var(--sr-row-ink) !important;')]}, ('look', (['default'],), {'states': ['Tab']}), r'^default, Tab: (top|right)$'),
            'not-from-the-box': ({'css': [(FOC, '.pnb-dlg-head:has(#nothing:focus) ~ #serverReportLayout #serverReportListTable tbody tr.selected {')]}, ('look', (['terminal'],), {'states': ['the box']}), r'^terminal, the box: top$'),
            'wherever-the-focus-is': ({'css': [(FOC, '#serverReportListTable tbody tr.selected {')]}, ('who', (), {}), r'^a click on a row$'),
            'not-on-gold': ({'css': [('.theme-graphite-brass #serverReportListTable tbody tr:hover { --sr-row-ink: #fff; }', '')]}, ('look', (['graphite-brass'],), {'states': ['the box, pointer']}), r'^graphite-brass, the box, pointer on it: top$'),
            'the-accent': ({'css': [('--sr-row-ink: var(--brand-text, var(--brand-primary, ', '--sr-row-ink: var(--brand-primary, var(--brand-text, ')]}, ('look', (T,), {'states': ['the box']}), r', the box: (top|bottom)$'),
            'no-line': ({'css': [('#serverReportListTable tbody tr.selected > td[data-col="FAV"] { box-shadow: inset 4px 0 0 var(--sr-row-ink); }', '')]}, ('look', (['midnight'],), {'states': ['the box']}), r'^midnight, the box: the line at the left$'),
            'line-on-all': ({'css': [('tbody tr.selected > td[data-col="FAV"] { box-shadow: inset 4px', 'tbody tr > td[data-col="FAV"] { box-shadow: inset 4px')]}, ('who', (), {}), r'^just opened$'),
            'line-in-the-first-cell': ({'css': [('tr.selected > td[data-col="FAV"] { box-shadow: inset 4px', 'tr.selected > td:first-child { box-shadow: inset 4px')]}, ('look', (['terminal'],), {'states': ['manage']}), r'^terminal, Manage Mode: the line at the left$'),
            'under-the-headings': ({'js': [('        revealRepoRow($row[0]);\n', '')]}, ('sight', ('dialog',), {'ways': ['the box']}), r'^dialog, the box: no row under the headings$'),
            'not-with-tab': ({'js': [("if (byKey) { revealRepoRow(this); }", '')]}, ('sight', ('dialog',), {'ways': ['Shift+Tab']}), r'^dialog, Shift\+Tab: no row under the headings$'),
            'old-browser': ({'js': [("try { byKey = e.target.matches(':focus-visible'); } catch (eV) { }", "byKey = e.target.matches(':focus-visible');")]}, ('who', (), {}), r'no error on the page$'),
            'pressed-away': ({'js': [("if (byKey) { revealRepoRow(this); }", 'revealRepoRow(this);')]}, ('press', ('dialog',), {}), r'^dialog: pressed, it stays$'),
            'the-headings-alone': ({'js': [('th.getBoundingClientRect().bottom - row', 'box.getBoundingClientRect().top + th.offsetHeight - row')]}, ('sight', ('Manage Mode',), {'ways': ['the box']}), r'^Manage Mode, the box: no row under the headings$'),
            'zoom-forgotten': ({'js': [(GO, 'if (hid > 0) { box.scrollTop -= Math.ceil(hid); }')]}, ('sight', ('Easy Read, Manage Mode',), {'ways': ['the rows']}), r'^Easy Read, Manage Mode, the rows: up, no further than it takes$'),
            'zoom-the-other-way': ({'js': [(GO, 'if (hid > 0) { box.scrollTop -= Math.ceil(hid * window.pnbZoomOf(box)); }')]}, ('sight', ('Compact',), {'ways': ['the rows']}), r'^Compact, the rows: no row under the headings$'),
            'before-the-details': ({'js': [("        $row[0].scrollIntoView({ block: 'nearest' });   // (listframe) last", "        // (listframe) last"), ("        if (focusRow) { $row[0].focus({ preventScroll: true }); }\n        var reportData = $row.data('full-report-data');", "        $row[0].scrollIntoView({ block: 'nearest' });\n        if (focusRow) { $row[0].focus({ preventScroll: true }); }\n        var reportData = $row.data('full-report-data');")]}, ('sight', ('phone',), {'ways': ['the box']}), r'^phone, the box: no row below the lower edge$'),
            'moves-always': ({'js': [('if (hid > 0) { box.scrollTop -=', 'if (hid) { box.scrollTop -=')]}, ('sight', ('dialog',), {'ways': ['the box']}), r'^dialog, the box: '),
            'bright-lines': ({'css': [(GRID + ' :is(td, th) { border-color: var(--pnb-grid); }', '')]}, ('lines', (['terminal'],), {}), r'^terminal: the lines of the cells'),
            'the-light-ones-too': ({'css': [(GRID + ' :is(td, th) {', '.registry-theme #serverReportListTable :is(td, th) {')]}, ('lines', (['harbor'],), {}), r'^harbor: the lines of the cells'),
            'the-older-ones-too': ({'css': [(GRID + ' :is(td, th) {', '.is-dark #serverReportListTable :is(td, th) {')]}, ('lines', (['dark-blue'],), {}), r'^dark-blue: the lines of the cells$'),
            'dark-between-the-headings': ({'css': [(GRID + ' thead th {', GRID + ' thead td {')]}, ('lines', (['neon-pulse'],), {}), r'^neon-pulse: the lines between the headings$'),
            'white-under-the-headings': ({'css': [('.is-dark #serverReportListTable thead th { border-bottom-color: var(--pnb-grid); }', '')]}, ('lines', (['graphite-brass'],), {}), r'^graphite-brass: the line under the headings'),
            'gray-as-it-was': ({'css': [(HAND % ('text-muted', 50, 'quiet'), '')]}, ('words', (['light-sepia'],), {'manage': (0,)}), r'^light-sepia, under the pointer: every word can be read$'),
            'gray-on-gold': ({'css': [('    --text-muted: color-mix(in srgb, var(--pnb-row-hover-text) 90%, var(--row-hover));\n', '')]}, ('words', (['graphite-brass'],), {'manage': (0,)}), r'^graphite-brass, under the pointer: every word can be read$'),
            'under-the-pointer-alone': ({'css': [('#serverReportListTable tbody tr:is(:hover, .selected) {\n    --text-muted', '#serverReportListTable tbody tr:hover {\n    --text-muted')]}, ('words', (['graphite-brass'],), {'manage': (0,)}), r'^graphite-brass, selected: every word can be read$'),
            'reports-alone': ({'css': [('#serverReportListTable tbody tr:is(:hover, .selected) {\n    --text-muted', '#serverReportListTable tbody tr[data-report-id]:is(:hover, .selected) {\n    --text-muted')]}, ('words', (['light-sepia'],), {'manage': (0,)}), r'^light-sepia, a search without a match'),
            'in-every-row': ({'css': [('#serverReportListTable tbody tr:is(:hover, .selected) {\n    --text-muted', '#serverReportListTable tbody tr {\n    --text-muted')]}, ('words', (['default'],), {'manage': (0,)}), r"^default: at rest the quiet words are in the theme's gray$"),
            'made-from-itself': ({'css': [('50%, var(--sr-quiet))', '50%, var(--text-muted))')]}, ('words', (['terminal'],), {'manage': (0,)}), r'^terminal, under the pointer: every word can be read$'),
            'no-longer-quiet': ({'css': [('color-mix(in srgb, var(--text-main, #222) 50%, var(--sr-quiet))', 'var(--text-main, #222)')]}, ('words', (['ember'],), {'manage': (0,)}), r'^ember, .*: the second line is quieter than the title$'),
            'green-as-it-was': ({'css': [(HAND % ('accent-success', 60, 'good'), '')]}, ('words', (['light-sepia'],), {'manage': (0,)}), r'^light-sepia, under the pointer: every word can be read$'),
            'green-on-gold': ({'css': [(GOLD % 'success', '')]}, ('words', (['graphite-brass'],), {'manage': (0,)}), r'^graphite-brass, under the pointer: every word can be read$'),
            'red-as-it-was': ({'css': [(HAND % ('accent-danger', 60, 'bad'), '')]}, ('words', (['default'],), {'manage': (1,)}), r'^default, Manage Mode, under the pointer: every word can be read$'),
            'red-on-gold': ({'css': [(GOLD % 'danger', '')]}, ('words', (['graphite-brass'],), {'manage': (1,)}), r'^graphite-brass, Manage Mode, under the pointer: every word can be read$'),
            'amber-as-it-was': ({'css': [(HAND % ('accent-warning', 60, 'warn'), '')]}, ('words', (['default'],), {'manage': (1,)}), r'^default, Manage Mode, under the pointer: every word can be read$'),
            'amber-on-gold': ({'css': [(GOLD % 'warning', '')]}, ('words', (['graphite-brass'],), {'manage': (1,)}), r'^graphite-brass, Manage Mode, under the pointer: every word can be read$'),
            'on-its-own-fill': ({'css': [('.theme-wolfpack-dark) #serverReportListTable .task-badge.inactive { --text-muted: var(--sr-quiet); }', '.theme-wolfpack-dark) #serverReportListTable .task-badge.inactive { }')]}, ('words', (['graphite-brass'],), {'manage': (0,)}), r'^graphite-brass, under the pointer: every word can be read$'),
            'heart-on-gold': ({'css': [('.theme-graphite-brass #serverReportListTable tbody tr:hover .favorite-icon {', '.theme-graphite-brass #serverReportListTable tbody tr:hover .no-icon {')]}, ('words', (['graphite-brass'],), {'manage': (0,)}), r'^graphite-brass, under the pointer: every word can be read$'),
            'empty-heart-as-it-was': ({'css': [('body:not(.is-dark) #serverReportListTable .favorite-icon:not(.is-favorite) {', 'body:not(.is-dark) #serverReportListTable .no-icon {')]}, ('words', (['default'],), {'manage': (0,)}), r'^default, under the pointer: every word can be read$'),
            'empty-heart-on-dark': ({'css': [('body:not(.is-dark) #serverReportListTable .favorite-icon:not(', 'body #serverReportListTable .favorite-icon:not(')]}, ('words', (['terminal'],), {'manage': (0,)}), r"^terminal: at rest the empty heart is quiet"),
            'empty-heart-too-thin': ({'css': [('var(--text-muted, #666) 80%, transparent)', 'var(--text-muted, #666) 50%, transparent)')]}, ('words', (['harbor'],), {'manage': (0,)}), r'^harbor: at rest the hearts can be seen$'),
            'every-heart-gray': ({'css': [('body:not(.is-dark) #serverReportListTable .favorite-icon:not(.is-favorite) {', 'body:not(.is-dark) #serverReportListTable .favorite-icon {'), ('color: color-mix(in srgb, var(--text-muted, #666) 80%, transparent) !important;', 'color: #999 !important;')]}, ('words', (['default'],), {'manage': (0,)}), r'^default: at rest the hearts can be seen$'),
            'heart-on-folio': ({'css': [('.theme-light-sepia #serverReportListTable tbody tr:is(:hover, .selected) .favorite-icon.is-favorite {', '.theme-light-sepia #serverReportListTable tbody tr:is(:hover, .selected) .no-icon {')]}, ('words', (['light-sepia'],), {'manage': (0,)}), r'^light-sepia, under the pointer: every word can be read$'),
            'owner-on-dark-blue': ({'css': [('.theme-dark-blue #serverReportListTable tbody tr:not(:hover, .selected) > td[data-col="EDITORS"] {', '.theme-dark-blue #serverReportListTable tbody tr:not(:hover, .selected) > td[data-col="NONE"] {')]}, ('words', (['dark-blue'],), {'manage': (0,)}), r"^dark-blue: at rest the editors' names"),
            'names-as-they-were': ({'js': [("'var(--accent-danger, #990000)' : 'var(--accent-success, #2f7d46)'", "'#990000' : '#2f7d46'")]}, ('words', (['terminal'],), {'manage': (0,)}), r"^terminal: at rest the editors' names"),
            'names-all-alike': ({'js': [("'var(--accent-danger, #990000)' : 'var(--", "'var(--accent-success, #2f7d46)' : 'var(--")]}, ('words', (['ember'],), {'manage': (0,)}), r"^ember: at rest the editors' names"),
            'theme-fill-in-contrast': ({'css': [('#openReportListLightbox #serverReportListTable tbody tr.selected:hover > td { background: Highlight !important; color: HighlightText !important; }', '')]}, ('contrast', (False,), {}), r'^light, light-sepia, the pointer on the selected row'),
            'short-id': ({'css': [(IDS, IDS.replace('[data-col="SHORT_ID"], ', ''))]}, ('words', (['wolfpack-dark'],), {'manage': (0,)}), r'^wolfpack-dark, selected: every word can be read$'),
            'restore': ({'css': [(IDS, IDS.replace(', [data-col="STATUS"]', ''))]}, ('words', (['light-sepia'],), {'manage': (1,)}), r'^light-sepia, Manage Mode, under the pointer: every word can be read$'),
            'theme-color-in-contrast': ({'css': [('--sr-row-ink: HighlightText !important; --sr-row-in: -4px;', '')]}, ('contrast', (True,), {}), r"nothing in the theme's color$"),
            'line-in-contrast': ({'css': [('#serverReportListTable tbody tr.selected > td[data-col="FAV"] { box-shadow: none; }', '')]}, ('contrast', (False,), {}), r'the fill goes round the frame$'),
            'at-the-edge-in-contrast': ({'css': [(' --sr-row-in: -4px;', '')]}, ('contrast', (True,), {}), r'the fill goes round the frame$')}
        i = a.index('--mutants'); names = a[i + 1].split(',') if len(a) > i + 1 and not a[i + 1].startswith('--') else [n for n in FAULTS if EDGE or FAULTS[n][1][0] != 'contrast']; bad = 0; jobs = []
        for n in names: what, (part, args, kw), red = FAULTS[n]; jobs.append((part, args, dict(kw, page=L.plant(n, what)), n, red))
        for j, r, e in many(jobs, lanes):
            r = [x for x in r if not x[1]]; hit = [x for x in r if re.search(j[4], x[0])]; bad += not hit; print('%s  %-24s %s' % ('caught' if hit else 'MISSED', j[3], '%s: %s' % (hit[0][0], hit[0][2][:110]) if hit else e or 'red: %s' % [x[0] for x in r][:4]), flush=True)
        print('%d faults, %d missed, %d s' % (len(names), bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad or not names else 'GREEN')); sys.exit(1 if bad or not names else 0)
    J = [('words', (T[i::4],), {}) for i in range(4)] + [('look', (T[i::4],), {}) for i in range(4)] + [('lines', (T[i::2],), {}) for i in range(2)] + [('sight', (n,), {}) for n in SHAPES] + [('ends', (), {}), ('who', (), {}), ('who', ('page=1',), {})] + [('press', (n,), {}) for n in ('dialog', 'Manage Mode', 'own page', 'Easy Read')] + [('contrast', (d,), {}) for d in (True, False) if EDGE]
    parts = [p for p in ('look', 'who', 'sight', 'press', 'lines', 'words', 'contrast') if (not only or p in only.split(',')) and (p != 'contrast' or EDGE)]; of = lambda j: 'look' if j[0] == 'ends' else j[0]; got = many([j for j in J if of(j) in parts], lanes)
    FLOOR = {'look': 22 * 41 + 60, 'who': 2 * 19, 'sight': len(SHAPES) * 11, 'press': 16, 'lines': 13 * 9 + 9 * 7 + 1, 'words': 22 * 15 + 3 * 3 + 1, 'contrast': 2 * (2 * 12 + 2)}; fail = total = 0
    for p in parts:
        res = [x for j, r, e in got if of(j) == p for x in r]; red = [x for x in res if not x[1]]; more = ['only %d checks, not %d' % (len(res), FLOOR[p])] * (len(res) < FLOOR[p]) + ['%s: %s' % (j[:2], e) for j, r, e in got if of(j) == p and e]; fail += len(red) + len(more); total += len(res) - len(red)
        print('%-8s %4d checks: %s' % (p, len(res), 'as it should be' if not red and not more else '%d RED' % (len(red) + len(more)))); [print('FAIL %s: %s | %s' % (p, x[0], x[2])) for x in red[:40]]; [print('FAIL %s: %s' % (p, x)) for x in more]
    print('TOTAL pass=%d fail=%d, %d s' % (total, fail, time.time() - t0)); print('RESULT: ' + ('RED' if fail or not parts else 'GREEN')); sys.exit(1 if fail or not parts else 0)
finally: L.end()
