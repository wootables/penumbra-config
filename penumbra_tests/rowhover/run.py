# =============================================================================
# rowhover - the row under the pointer, 2026-12-07: how it looks, and what the rules that light it cost
#   py -3 run.py [--stage DIR] [--part P,P] [--themes T,T] [--mutants | --mutant NAME,NAME] [--keep]
# WHY. The hover rules of css\main.css asked the pivot's ROW whether the pointer is on one of its group labels:
#     tr:hover:where(:not(:has(> td[rowspan]:not([rowspan="1"]):hover))) td ...
# For every :has() that stands before the last part of a selector the browser keeps ONE list of what it may change, shared by
# the whole page. A bare td in it stands for every cell, so each tooltip, menu or toast added to the page worked out every cell
# again, in flat tables too: about 50 ms each on 15,000 cells. The rules now ask the CELL (three guards, see the comment at the
# first of them in main.css). A second rule paid in the same way, for a class: thead th:has(> .sort-icon) > .sort-icon places the
# icon of a heading, and the headings of nested tables hold that class by the thousand. It is thead th > .sort-icon.sort-icon now.
# This suite holds both sides of it: nothing may look different, and no such rule may come back.
#   scan   S-has     no rule of any stylesheet of the app (css\*.css, the themes' own CSS, the style blocks of index.php) asks a :has()
#                    of something around a last part that names only a tag, such as td. On the last part itself it is fine, and around
#                    a class that few elements have (a class that many have: only the counts below see it). cssscan.py has the cases,
#                    measured in the browser (S-scan: it still tells them apart).
#          S-guards  every rule that lights a pivot cell with its row carries the three guards, in their order, inside :where()
#          S-sibling (2026-12-16, uifast) no rule of any stylesheet has a ":hover ~": with one anywhere, the browser goes through every later
#                    sibling of whatever the pointer enters or leaves - on a flat table of 24,000 rows 2.8 ms a row passed over instead of 1.2.
#                    The third guard was written that way from 2026-12-07; the label under the pointer wears data-pnb-over now (js\main.js).
#   cost   C-flat, C-nested, C-pivot   one element added to the page and taken away again: how many elements are worked out (a count
#                    from a trace, not a time, so a busy machine changes nothing). With the pointer away, on a row or a value, and on a
#                    group label. C-nested is the flat table with a small table in nearly every row: hundreds of sort icons.
#   looks  L-<theme> a nested pivot with the pointer on each of 24 places, with groups open and folded: the row under the pointer
#                    lights; a label that spans rows never lights with its row, and pointing at it lights nothing; a folded group's row
#                    lights whole; a cell with a colour scale or a background of its own keeps it; no other row and no text changes.
#                    Every place in the five older themes that have rules of their own, in the default and in one newer dark theme;
#                    four places in the others.
#   flat   F-<theme> a row of the flat table and of the grouped view lights, its neighbours do not (one selector the browser cannot
#                    read drops its whole rule, and these tables share theirs with the pivot)
#          F-icons   the sort icon of a heading sits in its gutter: the flat table's, a breakdown's and the change log's
#   moves  M-moves   straight from each of 7 places to each other: as promised, and what the browser kept up to date is what it
#                    works out from scratch. M-click: the arrow of a group clicked twice under a pointer that stays still.
# Edge headless, the real main.js, real pointer moves (CDP Input.*; a dispatched mouseover is not :hover). Stages into
# %TEMP%\pnb_rh_* and removes it; writes nothing to the webroot. --stage DIR: the files under test (css\main.css ...), the rest
# from live. --mutants breaks the rules one way at a time; the checks named there must turn red. Two minutes; the mutants four and a half.
# =============================================================================
import itertools, json, os, re, sys, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cssscan
from rig import APP, Browser, Stage, open_report

args = sys.argv[1:]
def opt(name):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir, parts, only, one_mutant = opt('--stage'), opt('--part'), opt('--themes'), opt('--mutant')
all_mutants, keep = flag('--mutants'), flag('--keep')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
PARTS = ['scan', 'cost', 'looks', 'flat', 'moves']
parts = parts.split(',') if parts else PARTS
if [p for p in parts if p not in PARTS]: raise SystemExit('the parts are: ' + ' '.join(PARTS))
def pick(rel):
    p = os.path.join(stage_dir or APP, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
def read(p): return open(p, encoding='utf-8', errors='surrogateescape', newline='').read()

FULL = ['theme-default', 'theme-midnight', 'theme-dark-blue', 'theme-graphite-brass', 'theme-light-sepia', 'theme-wolfpack', 'theme-wolfpack-dark']
LAB = 'td[data-pnb-over]'          # what main.js puts on the spanning label under the pointer (2026-12-16, uifast)
LABOLD = 'td[rowspan]:not([rowspan="1"]):hover'
ROW, SPAN = ':where(tr:hover td)', ':where(:not([rowspan]), [rowspan="1"])'
AFT = ':where(:not(%s ~ td, %s ~ td td, %s tr:not(:hover) > td))' % (LAB, LAB, LAB)
PIVOT, FLAT, GROUPED = '#pivotResultTable', '#resultsTable', '#groupedResultsContainer'
LIMIT = 150          # elements worked out for one that comes and goes (29 to 77 when this was written; the pages have 603 to 6,300 of those that would pay)

res = []
def say(name, ok, detail=''):
    res.append((name, bool(ok))); print('  %s  %-28s %s' % ('PASS' if ok else 'FAIL', name, detail), flush=True)

# ---- scan ----------------------------------------------------------------------------------------------------------------
def no_where(s):
    """a selector without its :where() parts = all that counts for specificity"""
    while ':where(' in s:
        i = s.index(':where('); d, j = 1, i + 7
        while d: d += {'(': 1, ')': -1}.get(s[j], 0); j += 1
        s = s[:i] + s[j:]
    return s
def style_blocks(html):
    """the style blocks of a PHP page with everything else blanked, so that the line numbers stay"""
    blank = lambda t: re.sub(r'[^\n]', ' ', t); out, at = [], 0
    html = re.sub(r'<\?php.*?\?>', lambda m: blank(m.group(0)), html, flags=re.S)
    for m in re.finditer(r'<style[^>]*>(.*?)</style>', html, re.S): out += [blank(html[at:m.start(1)]), m.group(1)]; at = m.end(1)
    return ''.join(out)
SIBLING = re.compile(r':(?:hover|active)(?![\w-])(?:[^\s>+~,()]|\([^()]*\))*\s*~')
def part_sibling(texts):
    """a ':hover ~', in any corner of any selector"""
    cases = [('a:hover ~ b', 1), ('td[rowspan]:not([rowspan="1"]):hover ~ td td', 1), (':where(:not(x:hover ~ td))', 1), ('a:hover:not(.b)~c', 1), ('a:hover + b', 0), ('a:hover b ~ c', 0), ('a ~ b:hover', 0), ('a[data-over] ~ b', 0), ('a:hover-x ~ b', 0)]
    wrong = [s for s, w in cases if bool(SIBLING.search(s)) != bool(w)]
    hits = ['%s:%d %s' % (f, ln, sel[:110]) for f, t in texts for ln, head in cssscan.rules(t) for sel in cssscan.split_top(head) if SIBLING.search(sel)]
    say('S-sibling', not wrong and not hits, 'the scan is wrong about: %s' % wrong if wrong else '%d of them: %s' % (len(hits), ' | '.join(hits[:3])) if hits else 'none')
def lights_pivot(sel):
    ps = [p for p, _ in cssscan.parts(sel)]
    return PIVOT in sel and cssscan.tag(ps[-1]) == 'td' and '::' not in ps[-1] and any(cssscan.tag(p) == 'tr' and ':hover' in p for p in ps[:-1])
def part_scan(st, css):
    names = sorted({f for d in (APP, stage_dir or APP) if os.path.isdir(os.path.join(d, 'css')) for f in os.listdir(os.path.join(d, 'css')) if f.endswith('.css')})
    texts = [('css/' + f, css if f == 'main.css' else read(pick(os.path.join('css', f)))) for f in names]
    texts += [("the themes' CSS", re.sub(r'</?style[^>]*>', '', st.themecss)), ('index.php', style_blocks(st.index))]
    hits = ['%s:%d %s' % (f, ln, sel[:110]) for f, t in texts for ln, sel in cssscan.scan(t)]
    wrong = cssscan.selftest(); say('S-scan', not wrong, wrong or 'the scan tells its %d cases apart' % len(cssscan.YES + cssscan.NO))
    say('S-has', not hits and len(names) > 20, '%d of them: %s' % (len(hits), ' | '.join(hits[:3])) if hits else '%d rules in %d places' % (sum(len(cssscan.rules(t)) for f, t in texts), len(texts)))
    part_sibling(texts)
    seen, bad = 0, []
    for f, t in texts:
        for ln, head in cssscan.rules(t):
            if PIVOT not in head or ':hover' not in head: continue
            for sel in cssscan.split_top(head):
                sel = ' '.join(sel.split())
                if not lights_pivot(sel): continue
                seen += 1; rest = no_where(sel)
                why = 'no guards' if ROW + SPAN + AFT not in cssscan.last_part(sel) else 'more than a class or a tag outside :where()' if re.search(r'rowspan|:has\(|~', rest) else ''
                if why: bad.append('%s:%d %s: %s' % (f, ln, why, sel[:70]))
    say('S-guards', seen >= 5 and not bad, '%d of %d: %s' % (len(bad), seen, ' | '.join(bad[:3])) if bad else '%d selectors' % seen)

# ---- pages ---------------------------------------------------------------------------------------------------------------
JS = read(os.path.join(HERE, 'looks.js'))
def open_page(b, scn, rows):
    p = open_report(b, scn, rows); p.ev(JS); p.move(2, 2); return p
def theme(p, st, t): p.ev('RH.setTheme(%s)' % ', '.join(json.dumps(x) for x in ([i[0] for i in st.themes], t[0], bool(t[1]), bool(t[2])))); p.frames()
def errors(p, name):
    e = p.ev('JSON.stringify(window.__errors)')
    if e != '[]': say('E-' + name, False, e[:400])
def point(p, name):
    """the pointer away, the place scrolled into view, the look at rest taken, then the pointer on it"""
    p.move(2, 2); x, y = p.ev('RH.at(%s)' % json.dumps(name)); p.frames(); p.move(2, 2); p.ev('RH.rest()'); p.move(x, y)

ADD = "(function () { var d = document.createElement('div'); d.textContent = 'x'; document.body.appendChild(d); document.body.offsetHeight; getComputedStyle(d).color; d.remove(); document.body.offsetHeight; })()"
def cost(p, name, many, words_, where):
    """many: what the page must have enough of for the count to mean something, and its name; where: [(words, [x, y])]"""
    n_, seen = p.ev('document.querySelectorAll(%s).length' % json.dumps(many)), []
    for words, at in where:
        p.move(*at); seen.append((words, min(p.restyled(ADD) for _ in range(3))))
    say(name, n_ > 3 * LIMIT and all(n <= LIMIT for _, n in seen), '%d %s; worked out again: %s' % (n_, words_, ', '.join('%d with the pointer %s' % (n, w) for w, n in seen)))

def part_pivot(b, st, themes, do):
    bad = {t[0]: [] for t in themes}; n = dict.fromkeys(bad, 0)
    for page in 'df':
        p = open_page(b, 'pvscale', PIVOT + ' tbody tr')
        if page == 'f': p.ev('RH.fold()'); time.sleep(1)
        elif 'cost' in do:
            at = {k: p.ev('RH.at(%s)' % json.dumps(k)) for k in ('a value in a later row', 'the label of the group')}
            cost(p, 'C-pivot', PIVOT + ' tbody td', 'cells', [('away', (2, 2)), ('on a value', at['a value in a later row']), ('on a group label', at['the label of the group'])])
        if 'looks' in do:
            p.ev('RH.ownFill()')
            for t in themes:
                theme(p, st, t)
                for name in p.ev('RH.names(%s, %s)' % (json.dumps(page), json.dumps(t[0] not in FULL))):
                    point(p, name); r = p.ev('RH.check(%s)' % json.dumps(name)); n[t[0]] += 1
                    if r: bad[t[0]].append('%s%s: %s' % (name, ' (groups folded)' if page == 'f' else '', r))
        errors(p, 'pivot-' + page); p.close()
        if 'looks' not in do: break
    if 'looks' in do:
        for t in themes: say('L-' + t[0], n[t[0]] >= 4 and not bad[t[0]], '%d places' % n[t[0]] if not bad[t[0]] else '%d of %d: %s' % (len(bad[t[0]]), n[t[0]], ' | '.join(bad[t[0]][:2])))

def part_flat(b, st, themes, do):
    bad = {t[0]: [] for t in themes}
    if 'cost' in do:
        p = open_page(b, 'nested', FLAT + ' .nested-json-header .sort-icon')
        cost(p, 'C-nested', FLAT + ' .nested-json-header .sort-icon', 'sort icons in nested tables', [('away', (2, 2)), ('on a row', p.ev('RH.flatRow(%s)' % json.dumps(FLAT)))])
        errors(p, 'nested'); p.close()
    for scn, table, words in (('boot', FLAT, 'the flat table'), ('g', GROUPED, 'the grouped view')):
        p = open_page(b, scn, table + ' tbody tr')
        if scn == 'boot' and 'cost' in do: cost(p, 'C-flat', table + ' tbody td', 'cells', [('away', (2, 2)), ('on a row', p.ev('RH.flatRow(%s)' % json.dumps(table)))])
        if scn == 'boot' and 'flat' in do:
            i = p.ev('RH.icons()'); say('F-icons', i[0] >= 8 and not i[1], '%d headings' % i[0] if not i[1] else '%d of %d: %s' % (i[1], i[0], i[2]))
        if 'flat' in do:
            for t in themes:
                p.move(2, 2); theme(p, st, t); x, y = p.ev('RH.flatRow(%s)' % json.dumps(table)); p.frames(); rest = p.ev('RH.flatLook()')
                p.move(x, y); r = p.ev('RH.flatCheck(%s)' % json.dumps(rest))
                if r: bad[t[0]].append('%s: %s' % (words, r))
        errors(p, scn); p.close()
        if 'flat' not in do: break
    if 'flat' in do:
        for t in themes: say('F-' + t[0], not bad[t[0]], 'both' if not bad[t[0]] else ' | '.join(bad[t[0]]))

KEY = ['a value in the first row of a group', 'the label of the group', 'a value in a later row', 'the label of the inner group', 'the innermost label of the first row',
       'a value in the first row of the next inner group', 'the label of the next inner group']
def part_moves(b, st, themes):
    bad, click, n = [], [], 0
    for t in themes:
        p = open_page(b, 'pvscale', PIVOT + ' tbody tr'); theme(p, st, t)
        p.ev("document.querySelector('%s').scrollIntoView({ block: 'start' })" % PIVOT); p.frames()      # everything in view at once: nothing scrolls between two moves
        at = {k: p.ev('RH.at(%s, true)' % json.dumps(k)) for k in KEY + ['the arrow in the label of the group']}; p.move(2, 2); p.ev('RH.rest()')
        for a, c in itertools.permutations(KEY, 2):
            p.move(*at[a]); p.move(*at[c]); n += 1; r = p.ev('RH.check(%s)' % json.dumps(c)); old = p.ev('RH.stale()')
            if r or old: bad.append('%s, from %s to %s: %s' % (t[0], a, c, r or '%d cells not up to date' % old))
        x, y = at['the arrow in the label of the group']; p.move(x, y)
        for words, opened in (('closed', False), ('open again', True)):       # the pointer does not move between the two clicks
            p.mouse('mousePressed', x, y, 'left', 1); p.mouse('mouseReleased', x, y, 'left', 1); time.sleep(0.9); p.frames(); s, old = p.ev('RH.lit()'), p.ev('RH.stale()')
            if s['open'] != opened or not s['right'] or (s['want'] == 0) != opened or old: click.append('%s, %s: %s, %d not up to date' % (t[0], words, json.dumps(s), old))
        errors(p, 'moves'); p.close()
    say('M-moves', n and not bad, '%d moves' % n if not bad else '%d of %d: %s' % (len(bad), n, ' | '.join(bad[:2])))
    say('M-click', not click, '%d themes' % len(themes) if not click else ' | '.join(click))

def run(b, st, css, do, themes, js=None):
    """the checks of those parts against that main.css (and main.js)"""
    del res[:]; st.put_css(css); st.put_main(js)
    if 'scan' in do: part_scan(st, css)
    if 'cost' in do or 'looks' in do: part_pivot(b, st, themes, do)
    if 'cost' in do or 'flat' in do: part_flat(b, st, themes, do)
    if 'moves' in do: part_moves(b, st, [t for t in themes if t[0] in ('theme-default', 'theme-dark-blue')] or themes[:1])
    return [k for k, ok in res if not ok]

# ---- mutants: the rules broken one way at a time -------------------------------------------------------------------------
HAS = ':where(:not(:has(> td[rowspan]:not([rowspan="1"]):hover)))'
def each(css, fn, theme_=None):
    """fn over every selector that lights pivot cells (of one theme)"""
    done = [0]
    def head(m):
        if PIVOT not in m.group(0) or ROW not in m.group(0): return m.group(0)
        out = []
        for s in cssscan.split_top(m.group(1)):
            if ROW in s and (not theme_ or '.' + theme_ + ' ' in s): done[0] += 1; s = fn(s)
            out.append(s)
        return ','.join(out) + ' {'
    new = re.sub(r'^([^\n{}]*) \{$', head, css, flags=re.M)
    if done[0] < 5: raise SystemExit('mutant: only %d selectors' % done[0])
    return new
def swap(css, a, b, n=1):
    if css.count(a) != n: raise SystemExit('mutant: its text is there x%d, not x%d: %r' % (css.count(a), n, a[:90]))
    return css.replace(a, b)
def back(s):
    s = s.replace(ROW, '').replace(AFT, ''); i = s.index(' td', s.index('tr:hover')); return s[:i] + HAS + s[i:]
def ink(css):
    """dark blue's own text colour, in both of its rules"""
    out, n = [], 0
    for block in re.split(r'(?<=\n\})', css):
        if '.theme-dark-blue ' + PIVOT in block and ROW in block and 'color: var(--pnb-row-hover-text);' in block: n += 1; block = block.replace('color: var(--pnb-row-hover-text);', '')
        out.append(block)
    if n != 2: raise SystemExit('mutant ink: %d rules, not 2' % n)
    return ''.join(out)
AFTOLD = AFT.replace(LAB, LABOLD)
MARK = "now.forEach(function (td) { if (over.indexOf(td) === -1) td.setAttribute('data-pnb-over', ''); });"
ICON, ICONHAS = 'thead th > .sort-icon.sort-icon {', 'thead th:has(> .sort-icon) > .sort-icon {'
T3 = ['theme-default', 'theme-dark-blue', 'theme-light-sepia']
L3 = ['L-' + t for t in T3]
# (2026-12-17, uifast) A :has() with cells or icons after it made the browser work every one of them out at each small change, but only because some
# :has() stood on html or body as well. None does any more (suite uifast, H-sheets), and by itself such a rule costs nothing now. So the two mutants
# that show the old cost bring one along (before an element that is there: else the browser never asks it).
ONBODY = '\nbody:has(#zzNone) #resultsTable { color: inherit; }\n'
# name: (what it does, parts to run, checks that must be red, checks of those parts that must stay green)
MUTANTS = {
    'old': (lambda c: each(c, back) + ONBODY, ['scan', 'cost'], ['S-has', 'S-guards', 'C-pivot', 'C-flat'], []),                                                 # as it was: the row is asked
    'oldlooks': (lambda c: each(c, back), ['looks', 'flat'], [], L3 + ['F-theme-default']),                                                             # and looked the same
    'hasnew': (lambda c: c + '\nbody:has(#zzNone) td { color: inherit; }\n', ['scan', 'cost'], ['S-has', 'C-pivot', 'C-flat'], ['S-guards']),            # any other rule of that kind
    'hasall': (lambda c: c + '\n#zzNone:has(p) > * { color: inherit; }\n', ['scan'], ['S-has'], ['S-guards']),
    'hasinside': (lambda c: c + '\ntd:where(body:has(#zzNone) td) { color: inherit; }\n', ['scan', 'cost'], ['S-has', 'C-pivot', 'C-flat'], ['S-guards']),            # the same in other words
    'hasattr': (lambda c: c + '\nbody:has(#zzNone) td[data-column] { color: inherit; }\n', ['scan', 'cost'], ['C-flat'], ['S-has']),                                  # an attribute every cell has: only the count sees it
    'icons': (lambda c: swap(c, ICON, ICONHAS) + ONBODY, ['scan', 'cost', 'flat'], ['C-nested'], ['S-has', 'C-flat', 'C-pivot', 'F-icons', 'F-theme-default']),                                                    # the sort icons as they were: they looked the same
    'iconone': (lambda c: swap(c, ICON, ICON.replace('.sort-icon.sort-icon', '.sort-icon')), ['cost', 'flat'], ['F-icons'], ['C-nested', 'F-theme-default']),                                            # counts for less than the rules of other tables
    'row': (lambda c: each(c, lambda s: s.replace(ROW, '')), ['scan'], ['S-guards'], ['S-has']),                                                        # looks the same, and wide pivots draw twice as slowly
    'span': (lambda c: each(c, lambda s: s.replace(SPAN, '')), ['scan', 'looks'], ['S-guards'] + L3, ['S-has']),                                        # a label lights with the first row of its group
    'label': (lambda c: each(c, lambda s: s.replace(AFT, '')), ['scan', 'looks', 'moves'], ['S-guards', 'M-moves', 'M-click'] + L3, ['S-has']),         # pointing at a label lights that row
    'isnotwhere': (lambda c: each(c, lambda s: s.replace(':where(', ':is(')), ['scan'], ['S-guards'], ['S-has']),                                       # the guards count for specificity
    'sibling': (lambda c: each(c, lambda s: s.replace(AFT, AFTOLD)), ['scan', 'looks'], ['S-guards', 'S-sibling'], L3 + ['S-has']),                    # the guard as it was for nine days: it looks the same
    'sibnew': (lambda c: c + '\n#zzNone:hover ~ p { color: inherit; }\n', ['scan'], ['S-sibling'], ['S-guards', 'S-has']),
    'nomark': (lambda c: c, ['scan', 'looks', 'moves'], ['M-moves', 'M-click'] + L3, ['S-guards', 'S-sibling'], lambda j: swap(j, MARK, '')),           # nobody marks the label
    'stays': (lambda c: c, ['moves'], ['M-moves'], [], lambda j: swap(j, "if (now.indexOf(td) === -1) td.removeAttribute('data-pnb-over');", '')),     # a label keeps its mark
    'onetheme': (lambda c: each(c, lambda s: s.replace(AFT, ''), 'theme-light-sepia'), ['scan', 'looks'], ['S-guards', 'L-theme-light-sepia'], ['L-theme-default', 'L-theme-dark-blue']),
    'ownfill': (lambda c: each(c, lambda s: s.replace(':not([style*="background"])', '')), ['looks'], L3, []),                                           # a cell's own background goes
    'scale': (lambda c: each(c, lambda s: s.replace(':not(.pnb-heat-fill)', '').replace(':not([style*="background"])', ':not([style*="background:"])')), ['looks'], L3, []),
    'ink': (ink, ['looks'], ['L-theme-dark-blue'], ['L-theme-default', 'L-theme-light-sepia']),                                                         # the older dark theme's own text colour
    'gradient': (lambda c: swap(c, PIVOT + ' tbody tr:hover' + HAS + ' {', PIVOT + ' tbody tr:hover {'), ['looks'], L3, []),                             # the row itself behind its cells
    'unreadable': (lambda c: swap(c, FLAT + ' tbody tr:hover:not(.hover-disabled) td:not(.pnb-heat-fill)', FLAT + ' tbody tr:hover:not(.hover-disabled) td:zz(1):not(.pnb-heat-fill)'),
                   ['flat'], ['F-theme-default'], ['F-theme-dark-blue']),                                                                              # one bad selector takes the rule's others with it
}

t0 = time.time(); rc = 1; b = None; css = read(pick(os.path.join('css', 'main.css'))); st = Stage(pick, keep)
try:
    print('under test: %s' % (stage_dir or APP), flush=True)
    if parts != ['scan'] or all_mutants or one_mutant: b = Browser(st.dir)
    known = [t[0] for t in st.themes]; want = only.split(',') if only else known
    if [t for t in want if t not in known]: raise SystemExit('the themes are: ' + ' '.join(known))
    if all_mutants or one_mutant:
        good = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            fn, do, must, stay, *more = MUTANTS[m]; print('mutant %s' % m, flush=True)
            red = run(b, st, fn(css), do, [t for t in st.themes if t[0] in T3], more[0](st.main) if more else None)
            ok = all(x in red for x in must) and not [x for x in red if x in stay or x.startswith('E-')] and all(x in [k for k, _ in res] for x in must + stay)
            good += ok; bad += not ok
            print('  %s mutant %s' % ('CAUGHT' if must else 'SAME  ', m) if ok else '  FAIL mutant %s: must be red %s, must stay green %s, red are %s' % (m, must, stay, red), flush=True)
        print('SUMMARY mutants right=%d wrong=%d' % (good, bad)); rc = 1 if bad else 0
    else:
        red = run(b, st, css, parts, [t for t in st.themes if t[0] in want])
        print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(red), len(red), ' '.join(red) or 'none')); rc = 1 if red or not res else 0
finally:
    if b: b.close()
    st.close()
print('%d s' % (time.time() - t0)); print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED'))
sys.exit(rc)
