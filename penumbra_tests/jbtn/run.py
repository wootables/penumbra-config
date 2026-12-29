# =============================================================================
# THE JOURNAL'S BUTTONS CAN BE READ ("jbtn", 2026-12-28): every button of the Report Journal, on every theme, at rest, with the pointer on its row,
# under the pointer, with the keyboard's focus and pressed: words 4.5:1 or better on what lies behind them, signs 3:1; and what has the focus is never
# faded, its ring would be too. README section 5.
# Since hidex (2026-12-28) the grey signs beside them too: the x and the chevron of a group's band, the arrows that collapse a pivot's rows.
#
#   py -3 run.py                  everything, on the live webroot (four minutes)
#   py -3 run.py --app D          a build laid out like the webroot
#   py -3 run.py --only a,b       these parts: buttons, lines, post, still, table, boxes, read
#   py -3 run.py --themes a,b     these themes alone (terminal, dark-blue ...)
#   py -3 run.py --mutants [a,b]  the planted faults (faults.py), each must turn its button red (under two minutes)
#   py -3 run.py --firefox        the same in the installed Firefox (firefox.py; five minutes)
#   py -3 run.py --all            also what is left as it is (LEFT), with its numbers
#   py -3 run.py --lanes 2        fewer at a time, on a busy PC (4)
#
# buttons  the journal's window, its Files tab and the note cards, 52 screens (window.py, screens.js)
# lines    the other words of a note or a file's line, at rest and under the pointer
# post     a note card's Post looks the same before the window was ever open, and its style sheet with it
# still    what does not change with the pointer on the thing around it, because nothing lights up there: a file's size in the Files tab, a card's note,
#          the note icon and the arrow in a pivot group's spanning label
# table    the note icons of pivot rows and group bands (Stacked and List), the cells of the journal's columns, a band's x and chevron and a pivot's arrows,
#          open and shut; also with the pointer on another cell of the same row: by picture (table.py)
# boxes    a cell's date and text box; the Report Journal box in View Options, also while its columns wait for a row key
# read     what Options and Source open in that box while its columns wait: switched off, but there to be read
# The app's themes are read from its themes_config.php: a new one is tested without a word here.
# Needs the folders jfiles, picklist, jrowfeat and _lib beside this one (daybox too for --firefox), websocket-client and Pillow. Writes under %TEMP% only, and removes it.
# =============================================================================
import collections, concurrent.futures as cf, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.stdout.reconfigure(encoding='utf-8')
import window, table
from faults import FAULTS
B = __import__('firefox') if '--firefox' in sys.argv else None; Window, Table = (B.Window, B.Table) if B else (window.Window, table.Table)
a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only, want, lanes = opt('--app', opt('--dir', window.LIVE)), opt('--only'), opt('--themes'), int(opt('--lanes', '4')); app = app if app.startswith('\\\\') else os.path.abspath(app); want = want.split(',') if want else None
# left as it is, on purpose: (button, states, screens)
LEFT = [(r' \(off\)$', '', ''),                                                   # switched off: it says so by being faint
        (r'journal-private-toggle\.jf-a-priv', '', r'^addrun'),                   # the same: while the files are on their way
        (r'journal-chartwhole-btn(?!.*is-open)', r'^(rest|row)$', r'^chartbtn')]   # quiet until the pointer is on it (2026-10-09)
def left(screen, x): return any(re.search(b, x[2]) and re.search(s, x[1]) and re.search(c, screen) for b, s, c in LEFT)
FLOOR = {'buttons': (52, 108, 6700), 'lines': (13, 12, 460), 'post': (1, 1, 1), 'still': (3, 7, 18), 'table': (10, 25, 530), 'boxes': (7, 12, 130), 'read': (1, 6, 11)}   # screens, kinds of button, checks a theme: fewer is red, a screen that drew nothing is not green
# these must have been there to be measured, whatever else was
MUST = {'buttons': 'journal-note-reply-btn journal-note-edit-btn journal-rownote-reply-btn journal-rownote-edit-btn journal-note-priv-btn journal-rownote-priv-btn journalPostBtn journalInstallBtn journal-rownote-post journal-attach-chip journal-attach-chip.is-loading journal-attach-stop pnb-upbar-cancel pnb-sharednote-editbtn '
                   'pnb-sharednote-cancel journal-rownote-addbtn journal-chartwhole-btn.has-notes journal-chartwhole-btn.has-notes.is-open jf-view jf-more-btn jfPrintBtn jfZipBtn jf-a-go',
        'table': 'journal-field-cell.is-unknown journal-pvnote-btn journal-pvnote-btn.has-notes journal-pvnote-btn.is-group.has-notes journal-notes-btn journal-notes-btn.has-notes journal-field-cell journal-field-cell.is-empty journal-field-cell.is-date.is-empty journal-field-cell.is-text.is-empty '
                 'journal-field-cell.is-text.is-lookup.is-empty journal-toggle-box group-hide group-chevron pivot-group-expanded pivot-group-collapsed',
        'still': 'journal-attach-size journal-rownote-when journal-rownote-reply-btn journal-pvnote-btn.is-group journal-pvnote-btn.is-group.has-notes pivot-group-expanded',
        'boxes': 'pnb-datebox-save pnb-textbox-save pnb-textbox-clear journal-field-def-more journalAddColBtn', 'read': 'journal-field-opt-label journal-field-opt-color journal-lookup-src journal-lookup-notes'}
def line(x): return '%s %s%s' % (x[1], x[2], ' ' + x[3] if x[3] else '')

if '--mutants' in a:
    i = a.index('--mutants'); names = a[i + 1].split(',') if len(a) > i + 1 and not a[i + 1].startswith('--') else list(FAULTS); t0 = time.time()
    bad = 0
    def say(n, r):
        global bad
        screen, red = FAULTS[n][4], FAULTS[n][7]; got = [x for x in r['low'] if not left(screen, x)]; hit = [x for x in got if re.search(red, line(x))]; bad += not hit
        print('%s  %-16s %s' % ('caught' if hit else 'MISSED', n, '%s %.2f on %s' % (line(hit[0])[:80], hit[0][5], hit[0][0]) if hit else '%d checks, red: %s' % (r['n'], sorted({line(x) for x in got})[:3])), flush=True)
    win, tabs = [n for n in names if FAULTS[n][0] == 'window'], [n for n in names if FAULTS[n][0] == 'table']; tl = min(2, max(1, lanes - 1))
    def windows():   # one page for each fault, over the same scripts and themes
        lab = window.Window(app)
        try:
            for i in range(0, len(win), 6):
                q = {n: '%s?s=%s&m=%s&themes=%s' % (lab.plant(n, *FAULTS[n][1:4]), FAULTS[n][4], FAULTS[n][5], FAULTS[n][6]) for n in win[i:i + 6]}; r = lab.ask(list(q.values()))
                for n in q: say(n, (r.get(q[n]) or {}).get('out') or {'low': [], 'n': 0})
        finally: lab.end()
    def tables(some):
        lab = table.Table(app)
        try:
            for n in some: say(n, lab.measure(FAULTS[n][4], [FAULTS[n][6]], lab.plant(n, *FAULTS[n][1:4])))
        finally: lab.end()
    with cf.ThreadPoolExecutor(lanes) as ex: [f.result() for f in ([ex.submit(windows)] if win else []) + [ex.submit(tables, tabs[i::tl]) for i in range(tl) if tabs[i::tl]]]
    print('%d faults, %d missed, %d s' % (len(names), bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)

parts = [p for p in FLOOR if not only or p in only.split(',')]; res = {p: {} for p in parts}; errs = collections.Counter(); t0 = time.time(); q = '&themes=' + ','.join(want) if want else ''
win = Window(app) if set(parts) & {'buttons', 'lines', 'post', 'still'} else None
def ask(part, measure, screens):
    def go():
        r = win.ask(['p.html?s=%s&m=%s%s' % (s, measure, q) for s in screens])
        for s in screens:
            x = r.get('p.html?s=%s&m=%s%s' % (s, measure, q))
            for e in (x or {}).get('err') or ([] if x else ['no answer']): errs['%s: %s' % (s, str(e)[:160])] += 1
            if x and isinstance(x.get('out'), dict) and 'low' in x['out']: res[part][s] = x['out']
    return go
def tab(part, names):
    def go():
        lab = Table(app)
        try:
            for n in names:
                try: res[part][n] = r = lab.measure(n, want)
                except Exception as e: errs['%s: %s' % (n, str(e)[:300])] += 1; continue
                for e in r['err']: errs['%s: %s' % (n, str(e)[:160])] += 1
        finally: lab.end()
    return go
S = window.SCREENS; jobs = []
if 'table' in parts: jobs += [tab('table', [n]) for n in ('cells', 'grouped', 'pivotflat', 'pivot')] + [tab('table', n) for n in (['grouplist', 'grouplist-noted'], ['groupshut', 'grouphalf'], ['pivotshut', 'pivotones'])]
if 'boxes' in parts: jobs += [tab('boxes', ['datebox', 'textbox', 'lookbox']), tab('boxes', ['panel-all', 'panel-dup', 'panel-missing', 'panel-new'])]
if 'buttons' in parts: jobs += [ask('buttons', 'mBtn', S[i::14]) for i in range(14)]
if 'lines' in parts: jobs += [ask('lines', 'mLine', window.LINES[i::3]) for i in range(3)]
if 'post' in parts: jobs += [ask('post', 'mPost', ['card'])]
if 'still' in parts: jobs += [ask('still', 'mStill', ['files&ed=1', 'recnotes']), tab('still', ['pivot-still'])]
if 'read' in parts: jobs += [tab('read', ['panel-read'])]
try:
    with cf.ThreadPoolExecutor(lanes) as ex: [f.result() for f in [ex.submit(j) for j in jobs]]
finally:
    if win: win.end()
fail = 0; themes = len(want) if want else 22
for p in parts:
    n = sum(o['n'] for o in res[p].values()); kinds = {k for o in res[p].values() for k in o['kinds']}; low = collections.defaultdict(dict); quiet = collections.defaultdict(dict)
    for s, o in res[p].items():
        for x in o['low']:
            d = quiet if left(s, x) else low
            y = d[line(x)].get(x[0])
            if not y or y[0] > x[5]: d[line(x)][x[0]] = (x[5], x[6] or '-', x[7] or '-', x[4], s)
    f = FLOOR[p]; short = ['only %d %s, not %d' % (g, w, m) for g, m, w in ((len(res[p]), f[0], 'screens'), (len(kinds), f[1], 'kinds of button'), (n, f[2] * themes, 'checks')) if g < m]
    short += ['%s was not on any screen' % m for m in MUST.get(p, '').split() if not any(re.search(r'(^|[.#])' + re.escape(m) + r'($|[.# ])', k) for k in kinds)]
    fail += len(low) + len(short); print('%-8s %d screens, %d kinds, %d checks: %s' % (p, len(res[p]), len(kinds), n, 'all can be read' if not low and not short else '%d RED' % (len(low) + len(short))))
    for x in short: print('FAIL %s: %s' % (p, x))
    for d, w in ((low, 'FAIL'), (quiet if '--all' in a else {}, 'left')):
        for k, v in sorted(d.items(), key=lambda y: min(z[0] for z in y[1].values())): m = min(v.items(), key=lambda y: y[1][0]); print('%s %s: %s | %s on %s "%s" in %s' % (w, k[:110], ', '.join('%s %s' % (t, z[0] or z[3]) for t, z in sorted(v.items(), key=lambda y: y[1][0]))[:260], m[1][1], m[1][2], m[1][3], m[1][4]))
for e in errs: print('FAIL ' + e); fail += 1
print('TOTAL pass=%d fail=%d, %d s' % (sum(o['n'] for p in parts for o in res[p].values()), fail, time.time() - t0)); print('RESULT: ' + ('RED' if fail or not parts else 'GREEN')); sys.exit(1 if fail or not parts else 0)
