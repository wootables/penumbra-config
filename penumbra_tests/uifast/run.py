# =============================================================================
# uifast - what an ordinary move costs on a big report, 2026-12-16
#   py -3 run.py [--stage DIR] [--part P,P] [--only CHECK,CHECK] [--themes all | T,T] [--mutants | --mutant NAME,NAME] [--control]
#   py -3 measure.py --apps live=DIR,new=DIR      the times themselves (read its head: what is noise and what is not)
# WHY. On a report of 24,000 rows x 18 columns (446,000 elements) everything a reader does went through the whole table, several times
# over: 40 ms of a click, 110 of an Escape, 45 of a dialog, 4 of every row the pointer passed. Nothing was wrong in any one place; small
# things were asked in ways whose price grows with the page. What was changed, and what holds it here (counts, not times: a busy machine
# changes nothing):
#   same     jQuery.find answers the common shapes ($('.x'), lists, $('input[name=...]'), the table's rows, ...:visible) without a walk through
#            the rows (main.js, "The same question, asked the quick way"). S-<state>: every selector in the app's scripts, and 2,400 made
#            up from the page's own classes, ids and names, give the very list an untouched jQuery gives. S-quick: they do go the quick way.
#            S-loop: a class asked over and over goes back to jQuery's own way, whose list is kept. S-off: _pnbOffRows, the same.
#   asks     A-<action>: how many lookups of that action still go through every row: none for the everyday ones. A new one is
#            named with its line. (Write it so that the browser can stay out of the rows: one class, or an id in front.)
#   read     R-click: jQuery keeps the selectors it has read. It kept 50; the page's click handlers name about 350, so every click read them
#            all anew (three quarters of what a click cost). Now nothing is read twice.
#   fields   F-<action>: no everyday action ADDS a text box, a list of choices or a form to the page: each makes the browser's autofill
#            read the whole page 0.1 s later (125 to 200 ms on 24,000 rows). F-quick: Quick actions needs a new box at every opening; it
#            goes in as a tick box and is a text box before anything is drawn. F-works: and it is one: letters, caret, Escape. F-standin,
#            F-handover: pressed before its module is there, the small box of penumbra_palette_boot.js takes the letters and hands them over.
#            Not asked of the filter builder, which writes its rows of lists anew at every opening (left as it is).
#   visible  V-<state>: :visible asks for the style, not for the layout; the same answer as jQuery's own for every element of the page,
#            in a closed <details> too.
#   strip    T-still: a step of a scroll that changes nothing fades nothing (six fades a step before). T-<place>: the buttons that show
#            are the right ones at the top, in the middle, at the end, with a short table, a wide one. T-under: a dialog over the strip
#            is seen with one question.
#   rows     P-<theme>: each row is a layer of its own (isolation), so that a hover redraws one row and not 200, and not a pixel looks different:
#            at rest, hovered, a cell and a block picked, scrolled, columns frozen, a focus ring in the tightest rows.
#            P-on: the rule is there (not in Safari).
#   still    H-<change>: a small change (an inline style, a link or a button added or taken out, focus, a link pointed at, aria-expanded)
#            does not make the browser start again at <html> and go through the page. It did at each of them, through a :has() on html
#            or body: 2 ms on 24,000 rows, and so for every frame of a fade and of the bar under a notice. H-sheets reads the sheets for
#            it: no :has() on html or body, and no inline style asked for inside any :has(). H-siblings: nor a "* + *" or a "tr + tr td",
#            which count for whatever comes or goes; H-calm: every dialog was open, and a box put in before all else and taken out again
#            leaves the rest of the page as it is (28,000 elements styled anew, 80 to 160 ms, once a rule like "#bar ~ .dialog .tip" had
#            been asked: every tooltip and menu that went). H-none, H-tip, H-dark, H-dot, H-link: what
#            those rules did is done all the same (Rows "None", the tip in the dialogs, a dark theme's scrollbar, the dot on a phone, the notice
#            over a full-screen chart; more on the tip in the subsettip suite, the page behind a dashboard tile in fsexit).
#   rowwise  L-<dialog>: Copy and Download look for nested columns once an opening and ask each row's number once, Snapshots compares with the
#            view only when there is a snapshot, Email's estimate does not ask the browser about rows of another page. Counted in passes.
# The pivot's part (no ":hover ~" in any stylesheet) is the rowhover suite's: S-sibling there.
# The page is index.php's real body (rig.py says why), Edge headless, the real main.js, real mouse and keys. Stages into %TEMP%\pnb_btb_*
# and removes it; writes nothing to the webroot. --control: on the build before the change (git show 7b198a9) the checks marked new are red.
# Ten minutes, the 40 mutants half an hour; about twice that beside other suites.
# =============================================================================
import collections, glob, json, os, re, sys, time
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import rig as R
from rig import APP, Rig, QUIET

args = sys.argv[1:]
def opt(name, d=None):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage, parts, only, themes, one_mutant = opt('--stage'), opt('--part'), opt('--only'), opt('--themes'), opt('--mutant')
all_mutants, control = flag('--mutants'), flag('--control')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
app = os.path.abspath(stage) if stage else APP
PARTS = ['same', 'asks', 'read', 'fields', 'visible', 'strip', 'rows', 'still', 'rowwise']
parts = parts.split(',') if parts else PARTS
if [x for x in parts if x not in PARTS]: raise SystemExit('the parts are: ' + ' '.join(PARTS))
only = only.split(',') if only else None
THEMES = ['theme-default', 'theme-terminal', 'theme-blueprint', 'theme-dark-blue', 'theme-hello-kitty']

res, NEW = [], set()
def say(name, ok, detail='', new=False):
    if new: NEW.add(name)
    if only and name not in only: return
    res.append((name, bool(ok))); print('  %s  %-24s %s' % ('PASS' if ok else 'FAIL', name, detail), flush=True)
def clean(p, name):
    e = p.errors(); p.close()
    if e: say('E-' + name, False, json.dumps(e)[:300])
def text(f): return open(f, encoding='utf-8', errors='replace').read()

OPEN = '''[].some.call(document.querySelectorAll('[role="dialog"], .modal-prompt-overlay, .pnb-pal, [role="menu"], #settingsPanel.is-open'), e => (e.id !== "settingsPanel" || e.classList.contains("is-open")) && e.getClientRects().length && getComputedStyle(e).visibility === "visible" && !e.classList.contains("admin-floating-window") && !e.closest(".admin-floating-window"))'''
def shut(p):
    """Escape while something is open, and never once more: with nothing open it shows an editor the SQL console"""
    for _ in range(4):
        if not p.js(OPEN): return
        p.esc(); time.sleep(0.5)
PIVOT = {'pivot': {'v': 2, 'rows': ['V_STATUS', 'X_COL07'], 'cols': ['V_DATE:month'], 'vals': 'V_AMOUNT', 'agg': ['sum'], 'stickyColCount': 2, 'rowLayout': 'nested-static'}}      # labels that span their rows
def drawn(p, name):
    n = p.js('[document.querySelectorAll("#pivotResultTable tbody tr").length, document.querySelectorAll("#pivotResultTable td[rowspan]").length]')
    if n[0] < 20 or n[1] < 3: say('D-' + name, False, 'no pivot with group labels was drawn: %s' % n)

# ---- same --------------------------------------------------------------------------------------------------------------------
def literals():
    """every selector written out in the app's own scripts"""
    out = set()
    for f in glob.glob(os.path.join(app, 'js', '*.js')) + [os.path.join(app, 'index.php')]:
        if re.search(r'jquery|chart|codemirror|sql-formatter|\.min\.', os.path.basename(f)): continue
        for m in re.finditer(r'''(?:(?<![\w$.])(?:\$|jQuery)|\.(?:find|filter|is|not|closest|children|querySelectorAll|querySelector))\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")''', text(f)):
            x = (m.group(1) or m.group(2) or '').replace("\\'", "'").replace('\\"', '"').strip()
            if x and x[0] != '<': out.add(x)
    return sorted(out)
QUICK = ['.ui-tooltip', '.ui-autocomplete:visible', '.dash-drop-before, .dash-drop-after', '#sbPresetMount, .sb-preset-tip-standalone', 'input[name="copyFormat"]:checked', 'input[name="csvDownloadNestedOption"][value="keep"]',
         '#resultsTable tbody tr', '#resultsTable tbody tr:not(.search-hidden)', '#resultsTable > tbody > tr:not(.search-hidden)', '#resultsTable tfoot', '#resultsTable > thead > tr#tableHeader th:visible', '#tableHeader th:visible', 'body', 'input, textarea']
OFF = ['.context-submenu', '.infobox-overlay', '.ui-autocomplete', 'ul.journal-mention-dropdown', '.context-submenu, .infobox-overlay, .modal-prompt-overlay', 'div', '#results-wrapper', 'table', 'html', 'body', 'thead', 'th', 'tfoot', 'td', 'tr', 'input', '[id]']
def nested(n, cols, empty=(), inside=None, rows=R.bt.rows):
    rr = rows(n, cols, empty, inside)
    for i, r in enumerate(rr): r['X_COL08'] = None if i % 7 == 0 else '@@JSON' + json.dumps([{'WHO': 'Person %d' % k, 'PART': 10 * k} for k in range(1, 2 + i % 4)])
    return rr
def part_same(rig):
    lit = literals(); small = all_mutants or one_mutant
    if len(lit) < 2500: say('S-read', False, 'only %d selectors were read from the scripts' % len(lit)); return
    def look(p, what, seed):
        r = [p.js('UF.same(%s)' % json.dumps(lit[i:i + 600])) for i in range(0, len(lit), 600)] + [p.js('UF.same(UF.made(600, %d))' % (seed + k)) for k in range(1 if small else 4)]
        bad = [b for x in r for b in x['bad']]; say('S-' + what, not bad, '%d of %d differ: %s' % (sum(x['nbad'] for x in r), sum(x['n'] for x in r), ' | '.join(bad[:4])) if bad else '%d selectors, %d of them the quick way' % (sum(x['n'] for x in r), sum(x['quick'] for x in r)))
    p = rig.page(n=700, cols=14, rows_sel='50'); p.js('UF.second()'); look(p, 'flat', 7)
    slow = p.js('%s.filter(function (s) { return !(jQuery.find.quick && jQuery.find.quick(s)); })' % json.dumps(QUICK)); say('S-quick', not slow, 'the long way: ' + ' | '.join(slow) if slow else '%d shapes' % len(QUICK), new=True)
    time.sleep(0.2); loop = p.js('(() => { if (!jQuery.find.quick) return "no quick way"; const a = []; for (let i = 0; i < 60; i++) a.push(!!jQuery.find.quick(".ui-tooltip")); return [a.indexOf(false), a.lastIndexOf(true)]; })()')
    time.sleep(0.2); again = p.js('!!(jQuery.find.quick && jQuery.find.quick(".ui-tooltip"))'); say('S-loop', loop == [21, 20] and again, 'quick for the first 21 of a loop, then not, and again afterwards: %s %s' % (loop, again), new=True)
    t = p.js('''(() => { const q = jQuery.find.quick; if (!q) return "no quick way"; let t = performance.now(); performance.now = () => (t += 3); const a = [1, 2, 3].map(() => !!q(".uf-slow-one")); delete performance.now; return a.join(); })()''')
    say('S-slow', t == 'true,true,false', 'a selector that was slow twice goes the long way: %s' % t, new=True)
    off = p.js('window._pnbOffRows ? UF.offRows(%s) : ["not there"]' % json.dumps(OFF)); say('S-off', not off, ' | '.join(off) or '%d selectors' % len(OFF), new=True)
    # two elements with one id, and fields in a row: what the rig's page does not have by itself
    p.js('''(() => { const d = document.createElement("div"); d.id = "ufHome"; d.innerHTML = '<div id="ufTwin"><b class="uf-b">one</b></div><div id="ufTwin"><b class="uf-b">two</b></div>'; document.body.appendChild(d);
      document.getElementById("resultsTable").tBodies[0].rows[3].cells[2].innerHTML = '<label class="uf-b"><input type="checkbox" name="ufRow" checked> a row</label>'; return 1; })()''')
    r = p.js('UF.same(%s)' % json.dumps(['#ufTwin .uf-b:visible', '#ufTwin > .uf-b:visible', '#ufHome .uf-b:visible', '.uf-b:visible', '#ufTwin', '.uf-b, #ufTwin', '#ufHome .uf-b, .uf-b', 'input[name="ufRow"]:checked', 'input[name="ufRow"]', 'input', 'label', 'label, .uf-b', 'input[type="checkbox"]', 'input:checked', 'select', '#resultsTable input']))
    say('S-twins', not r['bad'], ' | '.join(r['bad']) or 'two elements with one id, a tick box in a row: %d selectors' % r['n'])
    g = p.js('UF.geo()'); p.click(g['box'][0] + 60, g['box'][1] + 10); p.type('nor'); p.enter(); time.sleep(1.5); look(p, 'search', 21)
    for b in ('copyActionsBtn', 'downloadBtn') if not small else (): p.js('(jQuery("#%s").trigger("click"), 1)' % b); time.sleep(1.2); look(p, b[:-3], 33); shut(p)
    clean(p, 'same'); p = rig.page(n=300, cols=12, inside=7); p.js('UF.second()'); look(p, 'inner', 66); clean(p, 'inner')
    if small: return
    was = R.bt.rows; R.bt.rows = nested
    try: p = rig.page(n=400, cols=14, console=True)
    finally: R.bt.rows = was
    p.js('UF.second()'); look(p, 'nested', 44); group(p); look(p, 'grouped', 55); clean(p, 'nested')
    p = rig.page(n=400, cols=12, state=PIVOT); drawn(p, 'same'); p.js('UF.second()'); look(p, 'pivot', 77); clean(p, 'pivot')

def group(p, opened=3):
    col = p.js('document.querySelectorAll("#tableHeader th[data-colname]")[6].getAttribute("data-colname")'); p.js('(Penumbra.groupByColumn(%s), 1)' % json.dumps(col)); time.sleep(3)
    p.js('(() => { const h = document.querySelectorAll("#groupedResultsContainer .group-header"); for (let i = 0; i < Math.min(%d, h.length); i++) h[i].click(); return 1; })()' % opened); time.sleep(1.5); return col

# ---- asks, read, fields: one pass over the everyday actions -------------------------------------------------------------------------
# (name, how many lookups may go through every row, red before the change). Where some are left: they ask for the table's own rows or its inner tables.
LIMIT = [('hover', 0, 0), ('click', 0, 1), ('arrows', 0, 0), ('wheel', 0, 0), ('pgdn', 0, 1), ('right', 0, 1), ('escmenu', 0, 0), ('headmenu', 0, 1), ('escnone', 2, 1), ('box', 0, 1), ('letters', 0, 0), ('filter', 2, 1), ('next', 2, 1), ('sort', 12, 1),
         ('settings', 0, 1), ('quick', 1, 1), ('quickletter', 0, 0), ('copy', 0, 1), ('download', 0, 1), ('group', 0, 1), ('pivot', 0, 1), ('chart', 0, 1), ('snapshots', 0, 1), ('filters', 0, 1), ('email', 1, 1)]
# what shows that the action did something: there afterwards, or (CHANGED) not what it was before
SHOWN = lambda sel: '[].some.call(document.querySelectorAll(%s), e => e.getClientRects().length && getComputedStyle(e).visibility === "visible")' % json.dumps(sel)
THERE = {'right': SHOWN('[role="menu"]'), 'headmenu': SHOWN('[role="menu"]'), 'box': 'document.activeElement.id === "tableSearch"', 'settings': 'document.getElementById("settingsPanel").classList.contains("is-open")', 'quick1': SHOWN('.pnb-pal'), 'quick': SHOWN('.pnb-pal'),
         'copy': SHOWN('#copyActionsLightbox'), 'download': SHOWN('#downloadActionsLightbox'), 'group': SHOWN('#groupingLightbox'), 'pivot': SHOWN('#pivotLightbox'), 'chart': SHOWN('#visualizationLightbox'), 'snapshots': SHOWN('#manageSnapshotsLightbox'), 'filters': SHOWN('#searchBuilderLightbox'), 'email': SHOWN('#emailLightbox')}
SEL = '[].map.call(document.querySelectorAll("#resultsTable .pnb-csel-active"), e => e.parentNode.rowIndex + "." + e.cellIndex).join()'
AT = 'document.getElementById("results-wrapper").scrollTop + scrollY + " " + (document.getElementById("results-wrapper").scrollLeft)'
CHANGED = {'click': SEL, 'arrows': SEL, 'wheel': AT, 'pgdn': AT, 'letters': 'document.getElementById("tableSearch").value', 'filter': 'document.getElementById("pageInfo").textContent', 'next': 'document.getElementById("pageInfo").textContent',
           'sort': 'document.querySelector("#resultsTable tbody tr").textContent', 'quickletter': 'document.getElementById("pnbPaletteInput").value'}
def part_actions(rig, do):
    p = rig.page(n=700); p.js('(UF.watch(), UF.fields(), UF.counters())'); g = p.js('UF.geo()'); rows, ths = g['rows'], g['ths']; cx = ths[3][0] + 60; limit = {n: (k, new) for n, k, new in LIMIT}
    yr = lambda i: rows[i % len(rows)][1] + rows[0][3] // 2
    def act(name, fn, settle=0.8, after=0):
        was = p.js(CHANGED[name]) if name in CHANGED else None
        p.js('(UF.came(), UF.zero(), UF.go())'); fn(); time.sleep(settle); wide = p.js('UF.end()'); came = p.js('UF.came()'); read = p.js('UF.n("read")')
        if 'asks' in do and name in limit:
            k, new = limit[name]; c = collections.Counter('%s (%s)' % (a, b[:70]) for a, b in wide)
            say('A-' + name, len(wide) <= k, '%d of them, %d allowed%s' % (len(wide), k, ': ' + ' | '.join('%dx %s' % (v, x) for x, v in c.most_common(4)) if len(wide) > k else ''), new=bool(new))
        if 'fields' in do and name not in ('(first)', 'filters'): say('F-' + name, not came, ' '.join(came) or 'none', new=name in ('quick1', 'quick'))
        if not (p.js(THERE[name]) if name in THERE else p.js(CHANGED[name]) != was if name in CHANGED else True): say('D-' + name, False, 'the action did nothing')
        if after: shut(p)
        return read
    button = lambda i: (lambda: p.click(*p.js('(() => { const b = document.getElementById("%s").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()' % i)))
    for b in ('pivotBtn', 'groupTableBtn', 'searchBuilderIcon', 'pivotBtn'): button(b)(); time.sleep(1.5); shut(p)      # what a first opening builds and fetches, once a page
    p.js('(document.activeElement && document.activeElement.blur(), document.getElementById("floating-button-container").style.pointerEvents = "none", 1)'); g = p.js('UF.geo()'); rows, ths = g['rows'], g['ths']      # the strip can stand over a button
    act('hover', lambda: [(p.move(cx + i % 3 * 120, yr(i + 1)), time.sleep(0.04)) for i in range(8)], 0.4)
    act('(first)', lambda: p.click(cx, yr(2))); read = act('click', lambda: p.click(cx, yr(3)))
    if 'read' in do: say('R-click', read == 0, '%d selectors read anew by a second click' % read, new=True)
    act('arrows', lambda: [p.key('ArrowDown', 'ArrowDown', 40) for _ in range(4)]); act('wheel', lambda: [(p.wheel(cx, yr(5), 120), time.sleep(0.04)) for _ in range(6)]); act('pgdn', lambda: p.key('PageDown', 'PageDown', 34))
    act('right', lambda: p.click(cx, yr(4), 'right')); act('escmenu', p.esc); act('headmenu', lambda: p.click(ths[4][0] + 50, ths[4][1] + 12, 'right'), after=True); act('escnone', p.esc, 1.2); p.esc(); time.sleep(0.8)      # the console shown, and away again
    act('box', lambda: p.click(g['box'][0] + 60, g['box'][1] + 10)); act('letters', lambda: p.type('nor')); act('filter', p.enter, 1.5)
    p.js('(() => { const b = document.getElementById("tableSearch"); b.value = ""; b.dispatchEvent(new Event("input", { bubbles: true })); b.focus(); return 1; })()'); p.enter(); time.sleep(1.5); p.js('(document.activeElement.blur(), 1)')
    act('next', button('nextPageBtn'), 1.2); act('sort', lambda: p.click(ths[2][0] + 40, ths[2][1] + ths[2][3] // 2), 2); p.js('(document.activeElement && document.activeElement.blur(), 1)')
    act('settings', lambda: p.key('s', 'KeyS', 83, text='s'), 1.5, True)
    act('quick1', lambda: p.ctrl('k'), 1.5, True); act('quick', lambda: p.ctrl('k'), 1.2)      # the first opening has a box of its own (penumbra_palette_boot.js)
    if 'fields' in do:
        p.type('so'); time.sleep(0.4); b = p.js('(() => { const i = document.getElementById("pnbPaletteInput"); return i && [i.type, i.value, i.selectionStart, document.activeElement === i, i.getAttribute("role"), i.placeholder.length > 5, document.querySelectorAll(".pnb-pal [role=option]").length > 0]; })()')
        say('F-works', b == ['text', 'so', 2, True, 'combobox', True, True], json.dumps(b)); p.key('Backspace', 'Backspace', 8); time.sleep(0.2); p.js('UF.came()')
    act('quickletter', lambda: p.type('r'), 0.8, True)
    for name, b in (('copy', 'copyActionsBtn'), ('download', 'downloadBtn'), ('group', 'groupTableBtn'), ('pivot', 'pivotBtn'), ('chart', 'visualizeBtn'), ('snapshots', 'snapshotBtn'), ('filters', 'searchBuilderIcon'), ('email', 'emailTableBtn')): act(name, button(b), 1.6, True)
    clean(p, 'actions')
    if 'fields' in do: part_standin(rig)

def part_standin(rig):
    """Quick actions pressed before its module is there: the stand-in box takes the letters and hands them over"""
    p = rig.page(n=60, cols=6, state={'ufLate': 1}); p.js('(document.activeElement && document.activeElement.blur(), UF.fields(), UF.came(), 1)'); p.ctrl('k'); time.sleep(0.8); p.type('so'); time.sleep(0.3); came = p.js('UF.came()')
    BOX = '(() => { const i = document.getElementById("pnbPaletteInput"); return i && [i.type, i.value, document.activeElement === i, document.querySelectorAll(".pnb-pal [role=option]").length > 0]; })()'
    a = p.js(BOX); say('F-standin', not came, ' '.join(came) or 'none', new=True); late = p.js('UF.late()'); time.sleep(2); came = p.js('UF.came()'); b = p.js(BOX)
    say('F-handover', late and a == ['text', 'so', True, False] and b == ['text', 'so', True, True], 'the stand-in %s, then %s' % (json.dumps(a), json.dumps(b))); say('F-own', not came, ' '.join(came) or 'none', new=True); clean(p, 'standin')

# ---- visible -----------------------------------------------------------------------------------------------------------------------
def part_visible(rig):
    p = rig.page(n=900, cols=12)
    def look(what): r = p.js('UF.visible()'); say('V-' + what, not r['differ'] and r['shown'] > 250, '%d elements, %d shown, %d differ %s' % (r['n'], r['shown'], r['differ'], ' | '.join(r['some'])))
    g = p.js('UF.geo()'); x, y = g['ths'][3][0] + 50, g['rows'][4][1] + 8; look('flat'); p.js('UF.details()'); look('details'); p.js('(document.getElementById("ufDetails").remove(), 1)'); p.click(x, y, 'right'); time.sleep(0.8); look('cellmenu'); p.esc(); p.click(x, g['ths'][3][1] + 12, 'right'); time.sleep(0.8); look('headmenu'); p.esc()
    p.js('(document.activeElement && document.activeElement.blur(), 1)'); p.key('s', 'KeyS', 83, text='s'); time.sleep(1.2); look('settings'); shut(p); p.ctrl('k'); time.sleep(1); look('quick'); shut(p)
    for b in ('copyActionsBtn', 'downloadBtn', 'pivotBtn', 'visualizeBtn', 'snapshotBtn'): p.js('(jQuery("#%s").trigger("click"), 1)' % b); time.sleep(1.3); look(b[:-3]); shut(p)
    group(p, 0); look('groups'); p.js('(document.querySelector("#groupedResultsContainer .group-header").click(), 1)'); time.sleep(1.2); look('opengroup')
    clean(p, 'visible'); p = rig.page(n=400, cols=12, state=PIVOT); drawn(p, 'visible'); look('drawnpivot'); clean(p, 'pivotvisible')

# ---- strip -------------------------------------------------------------------------------------------------------------------------
STRIP = '''(() => { const s = i => { const e = document.getElementById(i); return !!(e && e.getClientRects().length && +getComputedStyle(e).opacity > 0.5); }; const w = document.getElementById('results-wrapper'), d = document.scrollingElement;
  return { up: s('scrollTopBtn'), down: s('scrollBottomBtn'), left: s('scrollLeftBtn'), right: s('scrollRightBtn'), tall: w.scrollHeight > w.clientHeight + 4 || d.scrollHeight > d.clientHeight + 4, wide: w.scrollWidth - w.clientWidth }; })()'''
def part_strip(rig):
    p = rig.page(n=900, cols=17); p.js('UF.counters()'); g = p.js('UF.geo()'); cx, cy = g['ths'][3][0] + 60, g['rows'][3][1]
    p.wheel(cx, cy, 600); time.sleep(0.9); p.js('UF.zero()')
    for _ in range(10): p.wheel(cx, cy, 60); time.sleep(0.05)
    time.sleep(0.5); n = p.js('UF.n("fade")'); say('T-still', n == 0, '%d fades in ten steps of a scroll' % n, new=True)
    def right(name): time.sleep(0.8); s = p.js(STRIP); say('T-' + name, s['up'] == s['down'] == s['tall'] and s['left'] == s['right'] == (s['wide'] > 24), json.dumps(s))
    right('middle'); p.js('(document.getElementById("results-wrapper").scrollTop = 0, scrollTo(0, 0), 1)'); right('top'); p.js('(document.getElementById("results-wrapper").scrollTop = 1e6, scrollTo(0, 1e6), 1)'); right('end')
    p.js('(scrollTo(0, 0), jQuery("#rowsPerPageSelector").val("10").trigger("change"), 1)'); right('short'); p.js('(jQuery("#rowsPerPageSelector").val("200").trigger("change"), 1)'); time.sleep(0.5); p.wheel(cx, cy, 60); right('long')       # (the strip has always learnt of a longer table at the next scroll)
    p.js('(() => { const t = document.getElementById("resultsTable"); [].slice.call(document.querySelectorAll("#tableHeader th[data-column]"), 5).forEach(h => Penumbra.headerMenu.hideColumn && Penumbra.headerMenu.hideColumn(h.getAttribute("data-colname"))); return 1; })()'); p.wheel(cx, cy, 120); right('narrow')
    # a quick there and back: the last word counts
    p.js('(jQuery("#rowsPerPageSelector").val("10").trigger("change"), jQuery("#rowsPerPageSelector").val("200").trigger("change"), jQuery("#rowsPerPageSelector").val("10").trigger("change"), 1)'); right('thereandback')
    p.js('(jQuery("#rowsPerPageSelector").val("200").trigger("change"), 1)'); time.sleep(0.8); p.js('(jQuery("#copyActionsBtn").trigger("click"), 1)'); time.sleep(1.2); p.js('UF.zero()'); p.js('(document.dispatchEvent(new Event("scroll")), 1)'); time.sleep(0.8)
    covered = p.js('(() => { const b = document.getElementById("floating-button-container").getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!(e && e.closest(".lightbox, .download-lightbox, [role=dialog], .infobox-overlay, [id$=ightbox]")); })()'); n = p.js('UF.n("points")')
    say('T-under', covered and n == 0, '%d lists of all that lies under a point, with a dialog over the strip (%s)' % (n, covered), new=True); clean(p, 'strip')

# ---- rows --------------------------------------------------------------------------------------------------------------------------
OFFCSS = '#resultsTable > tbody > tr { isolation: auto !important; }'
def part_rows(rig, which):
    from PIL import ImageChops
    for th in which:
        for frozen in (0, 2):
            p = rig.page(n=500, cols=17, theme=th, state={'frozenCols': frozen} if frozen else None); p.js(QUIET); p.js('(() => { const s = document.createElement("style"); document.head.appendChild(s); window.XV = t => { s.textContent = t; return 1; }; return 1; })()')
            if th == which[0] and not frozen: on = p.js('[].every.call(document.getElementById("resultsTable").tBodies[0].rows, r => getComputedStyle(r).isolation === "isolate")'); say('P-on', on, 'every row a layer of its own' if on else 'rows without it', new=True)
            g = p.js('UF.geo()'); rows, ths = g['rows'], g['ths']; cx = ths[3][0] + 60; yr = lambda i: rows[i % len(rows)][1] + rows[0][3] // 2; bad, n = [], [0]
            def shot(css): p.js('XV(%s)' % json.dumps(css)); p.paint(); time.sleep(0.2); return p.shot().convert('RGB')
            # the last frozen column's soft edge: each cell draws its own and cuts it off at its top and bottom (clip-path); where a row begins at a
            # fraction of a pixel, the row above used to show through in one line of it, and as a layer of its own it does not: up to 13 of 255 shades
            edge = round(p.js('document.getElementById("resultsTable").tBodies[0].rows[0].cells[%d].getBoundingClientRect().right' % (frozen - 1))) if frozen else 0
            def box(a, b):
                m = ImageChops.difference(a, b).split(); m = ImageChops.lighter(ImageChops.lighter(m[0], m[1]), m[2])
                if frozen:
                    strip = (edge - 2, 0, edge + 8, m.height); e = m.crop(strip).point(lambda v: 255 if v > 24 else 0).getbbox()
                    if e: return 'the frozen edge', e
                    m.paste(0, strip)
                return m.point(lambda v: 255 if v > 4 else 0).getbbox()        # more than rounding
            def look(tag):
                time.sleep(0.4); a, b, c = shot(''), shot(OFFCSS), shot(''); d = box(a, b); n[0] += 1
                if d and not box(a, c): bad.append('%s at %s' % (tag, d))
            p.move(5, 5); look('at rest'); p.move(cx, yr(4)); time.sleep(0.4); look('a row hovered'); p.click(cx, yr(2)); p.move(5, 5); look('a cell picked')
            p.move(cx, yr(2)); p.mouse('mousePressed', cx, yr(2), held=1)
            for k in range(6): p.mouse('mouseMoved', cx + 60 * k, yr(2) + (yr(6) - yr(2)) * k // 5, held=1); time.sleep(0.04)
            p.mouse('mouseReleased', cx + 300, yr(6)); p.move(5, 5); look('a block picked'); p.esc()
            p.js('(() => { const c = document.getElementById("resultsTable").tBodies[0].rows[6].cells; c[2].innerHTML = "<button class=\\"journal-field-cell\\" type=\\"button\\">Open</button>"; c[4].innerHTML = "<a href=\\"#x\\">a link</a>"; document.body.classList.add("density-compact"); c[2].firstChild.focus({ focusVisible: true }); return 1; })()')
            look('a button with the focus'); p.js('(document.getElementById("resultsTable").tBodies[0].rows[6].cells[4].firstChild.focus({ focusVisible: true }), 1)'); look('a link with the focus'); p.js('(document.activeElement.blur(), document.body.classList.remove("density-compact"), 1)')
            p.wheel(cx, yr(5), 700); time.sleep(0.5); look('scrolled down'); p.js('(document.getElementById("results-wrapper").scrollLeft = 420, 1)'); look('scrolled sideways')
            if frozen: p.move(rows[0][0] + 30, yr(3)); time.sleep(0.4); look('a frozen cell hovered'); p.click(cx + 500, yr(6)); p.move(5, 5); look('a far cell picked')
            say('P-%s%s' % (th[6:], '-frozen' if frozen else ''), not bad and n[0] > 7, '%d states' % n[0] if not bad else '%d of %d: %s' % (len(bad), n[0], ' | '.join(bad[:3]))); clean(p, 'rows')

# ---- still -------------------------------------------------------------------------------------------------------------------------
def selectors(t):
    """every (line, selector) of a stylesheet; comments and strings passed over"""
    tok = re.compile(r'/\*|"|\'|[{};]'); i, buf, n = 0, [], len(t)
    while True:
        m = tok.search(t, i)
        if not m: return
        c = m.group(); buf.append(t[i:m.start()])
        if c == '/*': j = t.find('*/', m.end()); i = n if j < 0 else j + 2; continue
        if c in '"\'':
            j = m.end()
            while j < n and t[j] != c: j += 2 if t[j] == '\\' else 1
            buf.append(t[m.start():j + 1]); i = j + 1; continue
        if c == '{' and not ''.join(buf).strip().startswith('@'): yield t.count('\n', 0, m.start()) + 1, re.sub(r'\s+', ' ', ''.join(buf).strip())
        buf = []; i = m.end()
def has_rules(sel):
    """(the compound a :has() stands on, what stands in it) for each :has() of a selector"""
    for m in re.finditer(r':has\(', sel):
        d, j = 1, m.end()
        while j < len(sel) and d: d += {'(': 1, ')': -1}.get(sel[j], 0); j += 1
        k, d = m.start(), 0
        while k > 0 and (d or sel[k - 1] not in ' >+~,('):
            k -= 1; d += {')': 1, '(': -1}.get(sel[k], 0)
        yield sel[k:m.start()], sel[m.end():j - 1]
def dear_siblings(sel):
    """the + and ~ of a selector with nothing named on their left, where what they style has no name either, or only that of a thing every cell may hold:
    they count for whatever comes or goes, and reach every cell. ("div + div" does too, but for a few hundred elements: let be.)"""
    for s in split(sel, ','):
        c = [x for x in split(re.sub(r'\s*([>+~])\s*(?![^(\[]*[)\]])', r' \1 ', s), ' ') if x]; named = lambda x: re.search(r'[.#\[]', re.sub(r':[\w-]+\([^()]*\)', '', x))
        for i, x in enumerate(c):
            if x in '+~' and 0 < i < len(c) - 1 and not named(c[i - 1]):
                if not named(c[-1]) and re.match(r'[\w-]*', c[-1]).group() in ('', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'span', 'a', 'b', 'i', 'p', 'ul', 'li'): yield s.strip()
def split(s, at):
    """s cut at each "at" outside brackets and strings"""
    out, d, q, cur = [], 0, '', ''
    for ch in s:
        if q: q = '' if ch == q else q
        elif ch in '"\'': q = ch
        elif ch in '([': d += 1
        elif ch in ')]': d -= 1
        elif ch == at and not d: out.append(cur); cur = ''; continue
        cur += ch
    return out + [cur]
def part_still(rig):
    bad, n, sib = [], 0, []
    for f in sorted(glob.glob(os.path.join(rig.app, 'css', '*.css'))):
        name = os.path.basename(f); t = text(next(q for q in (os.path.join(rig.stage, name), f) if os.path.exists(q)))     # a mutant's is on the stage
        for line, sel in selectors(t):
            sib += ['%s:%d %s' % (name, line, s[:90]) for s in dear_siblings(sel)]
            for on, inside in has_rules(sel):
                n += 1
                if '[style' in inside: bad.append('%s:%d an inline style inside :has(): %s' % (name, line, sel[:90]))
                if re.match(r'(html|body|:root)(?![\w-])', on) and not on.startswith('html:not(.pnb-root)'): bad.append('%s:%d :has() on %s: %s' % (name, line, on[:30], sel[:90]))
    say('H-sheets', not bad and n > 40, ' | '.join(bad[:4]) or '%d :has() in the sheets' % n, new=True)
    say('H-siblings', not sib, ' | '.join(sib[:4]) or 'no + or ~ in the sheets that counts for everything', new=True)
    p = rig.page(n=700); p.js("""(() => { const d = document.createElement('div'); d.innerHTML = '<a href="#x" id="ufLink">a link</a> <input type="checkbox" id="ufTick"> <span id="ufBox" aria-expanded="false">a box</span>';
      d.style.cssText = 'position: fixed; left: 300px; top: 4px; z-index: 99999; background: #fff; padding: 4px'; document.body.appendChild(d); document.activeElement && document.activeElement.blur(); return 1; })()"""); time.sleep(0.6)
    B = 'document.getElementById("ufBox")'; link = p.js('(() => { const b = document.getElementById("ufLink").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()'); p.move(5, 500)
    for name, what, act in (('style', 'an inline style', lambda: p.js('(%s.style.opacity = "0.5", 1)' % B)), ('added', 'a link and a button added', lambda: p.js('(%s.insertAdjacentHTML("beforeend", "<a>x</a><button>y</button>"), 1)' % B)),
                            ('taken', 'and taken out', lambda: p.js('(%s.textContent = "", 1)' % B)), ('mark', 'aria-expanded', lambda: p.js('(%s.setAttribute("aria-expanded", "true"), 1)' % B)),
                            ('focus', 'the focus', lambda: p.js('(document.getElementById("ufTick").focus({ focusVisible: true }), 1)')), ('point', 'a link pointed at', lambda: p.move(*link))):
        hit = []
        for e in p.trace(act, 0.5, ['disabled-by-default-devtools.timeline.invalidationTracking']):
            d = (e.get('args') or {}).get('data') or {}
            if 'InvalidationTracking' in e.get('name', '') and str(d.get('nodeName', '')).split(' ')[0] in ('HTML', 'BODY') and (d.get('changedPseudo') == 'has' or 'has()' in str(d.get('reason', ''))): hit.append(d['nodeName'].split(' ')[0])
        say('H-' + name, not hit, '%s: %s' % (what, ', '.join('%s %d times' % kv for kv in collections.Counter(hit).items()) or 'nothing above it is asked again'), new=name not in ('focus', 'point'))
    # Rows "None": the flat table takes no room, a grouping shows, and all is as it was with rows again
    BOX = '(() => { const v = document.getElementById("table-view-container"), w = document.getElementById("results-wrapper"), c = getComputedStyle(v); return [Math.round(v.getBoundingClientRect().height) > 60, c.overflowY === "hidden" && c.height === "0px", w ? getComputedStyle(w).borderTopWidth : "", document.querySelectorAll("#pnbNoneCss").length]; })()'
    rows = lambda v: (p.js('(jQuery("#rowsPerPageSelector").val("%s").trigger("change"), 1)' % v), time.sleep(1.2)); was = p.js(BOX); rows('none'); none = p.js(BOX); group(p, 1); grp = p.js(BOX); p.js('(jQuery("#exitGroupedModeBtn, #ungroupBtn").first().trigger("click"), 1)'); time.sleep(1.5); rows('200'); again = p.js(BOX)
    say('H-none', was[0] and not was[1] and not none[0] and none[1] and none[2] == '0px' and grp[0] and not grp[1] and again[0] and not again[1] and again[3] == 0, 'flat %s, None %s, grouped %s, rows again %s' % (was, none, grp, again))
    # the Filter Builder's tip in the Copy, Download and Email dialogs goes while the search box holds a text, however it came there
    def opened(b, then=None):
        p.js('(document.activeElement && document.activeElement.blur(), 1)'); x, y = p.js('(() => { const b = document.getElementById("%s").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()' % b); p.click(x, y); time.sleep(1.1)
        r = p.js(then) if then else None; shut(p); return r
    def tips(v):
        p.js('(document.getElementById("tableSearch").value = %s, 1)' % json.dumps(v))
        return [opened(b, '(() => { const d = document.getElementById("%s"), t = d.querySelector(".pnb-subset-tip"); return getComputedStyle(d).display === "none" ? "closed" : getComputedStyle(t).display !== "none"; })()' % d)
                for b, d in (('copyActionsBtn', 'copyActionsLightbox'), ('downloadBtn', 'downloadActionsLightbox'), ('emailTableBtn', 'emailLightbox'))]
    p.js('(document.getElementById("floating-button-container").style.pointerEvents = "none", 1)'); tip = [tips(''), tips('nor'), tips('')]
    say('H-tip', tip == [[True] * 3, [False] * 3, [True] * 3], 'shown with the box empty, full, empty again: %s' % json.dumps(tip))
    # every dialog has been open once: what comes and goes at the start of the body still leaves the rest of the page alone
    for b in ('searchBuilderIcon', 'groupTableBtn', 'visualizeBtn', 'snapshotBtn'): opened(b)
    def redone(js): return sum(e['args'].get('elementCount', 0) for e in p.trace(lambda: p.js(js), 0.5) if e.get('name') == 'UpdateLayoutTree' and e.get('ph') == 'X')
    calm = [redone('(() => { window.ufZ = document.createElement("div"); document.body.insertBefore(ufZ, document.body.firstChild); return 1; })()'), redone('(ufZ.remove(), 1)')]
    say('H-calm', max(calm) < 400, 'a box put in before everything else, and taken out: %d and %d elements styled anew' % tuple(calm))
    # a notice about the link stands over a full-screen chart
    z = p.js("""(() => { const o = document.createElement('div'); o.id = 'chartCarouselOverlay'; document.body.appendChild(o); const d = document.getElementById('action_overlay'), w = document.createElement('div'); w.className = 'pnb-toast-card'; w.innerHTML = '<p id="undo_text">x</p>'; d.appendChild(w);
      const z = () => [+getComputedStyle(o).zIndex, +getComputedStyle(d).zIndex], a = z(); w.firstChild.className = 'pnb-linknote'; const b = z(); w.remove(); o.remove(); return [a, b]; })()""")
    say('H-link', z[0][0] > z[0][1] and z[1][1] > z[1][0] and z[0][0] > 2147483000, 'chart and notices %s, with one about the link %s' % tuple(z)); clean(p, 'still')
    # the window's scrollbar and the native controls follow the theme, whoever changes it (every way there writes the body's classes)
    LOOK = '(() => { const c = getComputedStyle(document.documentElement); return c.colorScheme + (c.scrollbarColor === "rgb(85, 85, 85) rgb(34, 39, 46)" ? " and a dark bar" : ""); })()'; p = rig.page(n=60, cols=6, theme='theme-default'); seen = [p.js(LOOK)]; clean(p, 'light'); p = rig.page(n=60, cols=6, theme='theme-terminal'); seen.append(p.js(LOOK))
    for f in ('remove', 'add'): p.js('(document.body.classList.%s("is-dark"), 1)' % f); time.sleep(0.2); seen.append(p.js(LOOK))
    say('H-dark', seen == ['normal', 'dark and a dark bar', 'normal', 'dark and a dark bar'], ' | '.join(seen))
    # a phone: the dot on the Columns button while a chip is on
    p.call('Emulation.setDeviceMetricsOverride', {'width': 800, 'height': 900, 'deviceScaleFactor': 1, 'mobile': False}); time.sleep(0.8)
    DOT = '(() => { const on = [].some.call(document.querySelectorAll("#sbColsSeg > .sb-chip"), c => !c.classList.contains("sb-off") && !/display: ?none/.test(c.getAttribute("style") || "")); return [on, getComputedStyle(document.getElementById("sbColsOpen"), "::after").content !== "none"]; })()'
    p.js('(jQuery("#sbColsSeg > .sb-chip").hide(), 1)'); time.sleep(0.2); a = p.js(DOT); p.js('(jQuery("#sbNested").text("1 nested").css("display", ""), 1)'); time.sleep(0.2); b = p.js(DOT); p.js('(jQuery("#sbNested").addClass("sb-off"), 1)'); time.sleep(0.2); c = p.js(DOT); p.js('(document.getElementById("sbColsSeg").insertAdjacentHTML("beforeend", "<span class=sb-chip id=ufChip>x</span>"), 1)'); time.sleep(0.2); d = p.js(DOT)
    say('H-dot', [a, b, c, d] == [[False, False], [True, True], [False, False], [True, True]], 'a chip on, the dot: %s' % json.dumps([a, b, c, d])); clean(p, 'phone')

# ---- rowwise -----------------------------------------------------------------------------------------------------------------------
def part_rowwise(rig):
    n = 700; p = rig.page(n=n, rows_sel='50'); p.js('UF.rowWise()'); p.js('(document.getElementById("floating-button-container").style.pointerEvents = "none", 1)')
    def opening(name, b, most, there):
        p.js('(document.activeElement && document.activeElement.blur(), 1)'); x, y = p.js('(() => { const b = document.getElementById("%s").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()' % b); p.js('UF.zero()'); p.click(x, y); time.sleep(1.4); k = p.js('UF.n("row")') / float(n)
        say('L-' + name, k <= most, '%.1f passes over the rows, %s allowed' % (k, most), new=True)
        if not p.js(SHOWN(there)): say('D-' + name, False, 'the dialog did not open')
        shut(p)
    opening('copy', 'copyActionsBtn', 3, '#copyActionsLightbox'); opening('download', 'downloadBtn', 3, '#downloadActionsLightbox'); opening('snapshots', 'snapshotBtn', 0.5, '#manageSnapshotsLightbox')
    p.js('(document.getElementById("lastPageBtn").click(), 1)'); time.sleep(1.2); opening('email', 'emailTableBtn', 0.1, '#emailLightbox'); clean(p, 'rowwise')

def run(rig, do, which):
    del res[:]
    if 'same' in do: part_same(rig)
    if {'asks', 'read', 'fields'} & set(do): part_actions(rig, do)
    if 'visible' in do: part_visible(rig)
    if 'strip' in do: part_strip(rig)
    if 'rows' in do: part_rows(rig, which)
    if 'still' in do: part_still(rig)
    if 'rowwise' in do: part_rowwise(rig)
    return [n for n, ok in res if not ok]

t0 = time.time(); rc = 1; print('under test: %s' % app, flush=True)
with Rig(app) as rig:
    if themes == 'all': which = re.findall(r"'(theme-[\w-]+)'\s*=>", rig.read('themes_config.php')); which = list(dict.fromkeys(which))
    else: which = themes.split(',') if themes else THEMES
    if all_mutants or one_mutant:
        import mutants; rc = mutants.go(rig, run, one_mutant.split(',') if one_mutant else None, res)
    else:
        red = run(rig, parts, which)
        if control:
            known = {n for n, ok in res if n in NEW}; wrong = sorted((known - set(red)) | (set(red) - known))
            print('CONTROL %d checks of something new, %d of them red here; wrong: %s' % (len(known), len(known & set(red)), ' '.join(wrong) or 'none')); rc = 1 if wrong or not known else 0
        else: print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(red), len(red), ' '.join(red) or 'none')); rc = 1 if red or not res else 0
print('%d s' % (time.time() - t0)); print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED')); sys.exit(rc)
