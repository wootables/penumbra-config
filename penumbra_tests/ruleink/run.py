# Colored words on the highlighted row ("ruleink", 2026-12-28). A rule may color the words of a cell or of a row and leave the ground alone. On the row under the pointer that color
# stood on the theme's highlight: plain red read at under 4.5:1 on 21 of the 22 themes, at 1.5:1 on Graphite & Brass. There the words are drawn darker or lighter now, as far as it takes
# (css/main.css, "Colored words on the row under the pointer"; themes_config.php works out a theme's number). README section 5.
#   py -3 run.py [--app DIR] [--only cell,row,own,real,numbers,plain,mouse,cost] [--themes a,b] [--lanes 3] [--mutants [a,b]] [--firefox]        (without --app: what is live)
# cell, row  fourteen colors on every kind of cell of six pages, given to the cell or to its row, on every theme: 4.5:1 on the highlight; still the same color; what reads there already
#            as it was; nothing at rest, nothing on a label that spans rows; every word that no rule has colored untouched (drawn in `currentcolor`); and the cell's `color` is the rule's own
#            all the time (emails and Excel read it). On Dark Blue and Graphite & Brass a colored row's words take the theme's color there, as any row's
# own        what else stands in such a row: HTML of a report's own, chips, buttons and links in colored words, things with a class, a nested table, a bar, a fill, a heat map, a pasted row,
#            one just jumped to, a selected cell, a comparison, a pivot's arrows and note icons ... At rest, and while words are copied, no rule of it finds any of them
# real       format() and a rewritten value, as the app itself draws them in the table, in groups and in a pivot
# numbers    highlights that no theme has yet, with the number themes_config.php gives them; every theme of its list has one, and one of its own wins
# plain      on paper and in Windows High Contrast: nothing of it (Edge only)
# mouse      a real pointer on the row, and a picture; on a pivot's tall label, whose row does not light up; of a word that Find has found there; a table of a report's own in a cell; and words that are copied or dragged from it are the rule's
#            color, with nothing on them that was not there before (Edge only)
# cost       no rule asks a ROW for its style attribute on the way to its cells: each style written on anything round the table would then work out all of them again
# Needs the folder jbtn beside this one, and what that needs. Writes under %TEMP% only, and removes it.
import base64, collections, concurrent.futures as cf, json, os, re, subprocess, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'jbtn')); sys.stdout.reconfigure(encoding='utf-8'); sys.dont_write_bytecode = True
import table, window
from table import CELL, GROUPED, PIV, PIVOT, SHUT, STATES
FOX = '--firefox' in sys.argv; Table = __import__('firefox').Table if FOX else table.Table
PROBE = open(os.path.join(HERE, 'probe.js'), encoding='utf-8').read(); a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only, want, lanes = opt('--app', opt('--dir', window.LIVE)), opt('--only'), opt('--themes'), int(opt('--lanes', '3')); app = app if app.startswith('\\\\') else os.path.abspath(app); want = want.split(',') if want else None

COLORS = {'none': '', 'red': 'red', 'green': 'green', '#777': '#777', 'blue': '#0000cc', 'yellow': '#ffee00', 'half': 'rgba(200, 0, 0, .6)', 'black .65': 'rgba(0, 0, 0, .65)', 'white .8': 'rgba(255, 255, 255, .8)', 'pale': '#e2e8f0', 'danger': 'var(--accent-danger, #c62828)', 'warning': 'var(--accent-warning, #8f6c00)', 'success': 'var(--accent-success, #1a7f37)', 'muted': 'var(--text-muted, #6b6b6b)'}
FLAT = dict(STATES['cells'][0], set={'visibleColumns': [0, 1, 2, 3, 4, 5]}); RULES = lambda *r: '\n'.join(r); ALL = "format(cell, STATUS, 1=1, 'color: #ff0000')"
def rules(cfg, text): return dict(cfg, set=dict(cfg.get('set', {}), reportSnippet=text))
PAGES = {'table': (FLAT, ''), 'group': (GROUPED(3), ''), 'pivot': (PIVOT('PROTOCOL TYPE', 'STATUS'), ''), 'shut': (PIVOT('PROTOCOL TYPE', 'STATUS', 'TITLE'), SHUT), 'flat pivot': (dict(CELL, set={'pivot': dict(PIV, rowLayout='flat')}), ''), 'totals': (PIVOT('PROTOCOL TYPE', cols=['STATUS']), ''),
         'ones': (PIVOT('PROTOCOL NO.', 'STATUS', 'PROTOCOL TYPE'), ''), 'real table': (rules(FLAT, ALL), ''), 'real group': (rules(GROUPED(3), ALL), ''), 'real pivot': (rules(PIVOT('PROTOCOL NO.', 'STATUS', 'PROTOCOL TYPE'), ALL), ''), 'real row': (rules(FLAT, "format(row, 1=1, 'color: #ff0000')"), '')}
INKS = ('table', 'group', 'pivot', 'shut', 'flat pivot', 'totals'); J = json.dumps; T = lambda: J(want)
HOVERS = [{'hover': h, 'dark': h[1] < '8'} for h in ('#000000', '#10243a', '#3a1010', '#2b2b2b', '#404a10', '#4a4a4a', '#004455', '#55006a', '#c8d8c0', '#ffffff', '#f4d0d0', '#d0e4ff', '#ffe066', '#c9c9c9')]
JOBS = [('own', 'group', 'riOwn(%s)' % T()), ('own', 'table', 'riOwn(%s)' % T()), ('own', 'ones', 'riOwnPivot(%s)' % T())] + [(m, n, 'riInk(%s, %s, %s)' % (J(COLORS), J(m == 'row'), T())) for n in INKS for m in ('cell', 'row')] + \
       [('real', 'real ' + n, "riReal(%s, %d, '255,0,0', %s)" % (J(s), k, T())) for n, s, k in (('table', '#resultsTable tbody td[style*="color"]', 5), ('group', '#groupedResultsContainer tbody td[style*="color"]', 5), ('pivot', '#pivotResultTable tbody td[data-row-field="1"][rowspan="1"], #pivotResultTable tbody td[data-row-field="1"]:not([rowspan])', 5), ('row', '#resultsTable tbody td', 5))] + \
       [('numbers', 'table', None), ('cost', '', None)] + [('plain', n, None) for n in ('table', 'pivot')] * (not FOX) + [('mouse', n, None) for n in ('table', 'pivot')] * (not FOX)
class Lab:   # a page's folder, its server and its browser
    def __init__(self): self.t = Table(app)
    def __enter__(self): return self
    def __exit__(self, *e): self.t.end()
    def page(self, name, page='harness.html'):
        cfg, act = PAGES[name]; t = self.t; p = t.PAGE(t, 'http://127.0.0.1:%d/%s?id=jrfix&scn=lookup&cfg=%s' % (t.hp, page, urllib.parse.quote(base64.b64encode(json.dumps(cfg).encode()).decode(), safe='')), 1500, 900)
        try: p.ev('document.getElementById("admWrapper").style.display = "none"; pseudoReady(); (function () { var s = document.createElement("style"); s.textContent = "#action_overlay { visibility: hidden !important; }"; document.head.appendChild(s); })(); 1'); p.ev(table.THEN % (act + ' (0, eval)(%s);' % json.dumps(PROBE)))
        except Exception: p.close(); raise
        return p
    def go(self, part, name, js, page='harness.html', source=None):
        if part == 'cost': return cost(source or window.rd(os.path.join(app, 'css', 'main.css')))
        p = self.page(name, page)
        try:
            if part == 'numbers': r = numbers(p, source or os.path.join(app, 'themes_config.php'))
            elif part == 'plain': r = plain(p)
            elif part == 'mouse' and name == 'pivot': r = tall(p)
            elif part == 'mouse': r = mouse(p, source or window.rd(os.path.join(app, 'js', 'penumbra_cellsel.js')))
            else: r = p.ev(js)
            r['bad'] += [['', '', '', 'error: ' + str(e)[:200]] for e in p.ev('window.ERR || []')]; return r
        finally: p.close()

def php(code, *args): return subprocess.run([window.PHP, '-n', '-r', code, *args], capture_output=True, text=True, encoding='utf-8').stdout
def numbers(p, file):
    one = 'require $argv[1]; $o = array(); foreach (json_decode($argv[2], true) as $x) $o[] = penumbra_row_ink(array("isDark" => $x["dark"], "cssVars" => array("row-hover" => $x["hover"]) + (isset($x["more"]) ? $x["more"] : array()))); echo json_encode($o);'
    ask = HOVERS + [{'hover': '#332715', 'dark': True, 'more': {'pnb-row-ink-min': '.9'}}, {'hover': '#e0e0e0', 'dark': False, 'more': {'pnb-row-ink-max': '.02'}}, {'hover': 'var(--x)', 'dark': True}, {'hover': '#ffffff80', 'dark': False}]; got = json.loads(php(one, file, json.dumps(ask)) or '[]'); bad = []
    if len(got) != len(ask): return {'n': 1, 'bad': [['', '', '', 'themes_config.php gave no numbers: %s' % got]]}
    for x, css in zip(HOVERS, got):
        if not re.fullmatch(r'--pnb-row-ink-%s: (0|1|0\.\d+)' % ('min' if x['dark'] else 'max'), css): bad.append(['', x['hover'], '', 'the number is %r' % css])
        x['css'] = css
    bad += [['', a['hover'], '', 'a number all the same: %s' % g] for a, g in zip(ask[len(HOVERS):], got[len(HOVERS):]) if g]   # (a theme that names its own; a highlight that is no plain color)
    all_ = json.loads(php('require $argv[1]; $o = array(); foreach (penumbra_get_themes() as $id => $t) $o[$id] = array($t["isDark"], isset($t["cssVars"]["row-hover"]) ? $t["cssVars"]["row-hover"] : "", isset($t["cssVars"]) && $t["cssVars"] ? penumbra_row_ink($t) : ""); echo json_encode($o);', file)); css = php('require $argv[1]; penumbra_emit_theme_css();', file)
    mine = {k: v for k, v in all_.items() if v[1]}   # (each one with a highlight in the list; Chalkboard names its own: the board's light lies over its rows)
    if len(mine) < 16: bad.append(['', '', '', 'only %d themes with a highlight in the list' % len(mine)])
    for k, v in mine.items():
        m = re.search(r'body\.%s \{([^}]*)\}' % re.escape(k), css); got = re.findall(r'--pnb-row-ink-\w+: [^;]*', m[1]) if m else []
        if len(got) != 1 or not re.fullmatch(r'--pnb-row-ink-%s: 0?\.\d+' % ('min' if v[0] else 'max'), got[0]) or v[2] and got[0] != v[2]: bad.append([k, '', '', 'no number in its styles, or a wrong one: %s' % got])
    r = p.ev('riNew(%s, %s)' % (J(HOVERS), J([c for n, c in COLORS.items() if c and 'var' not in c] + ['#000', '#fff', '#8000ff', '#ff00ff', '#00ffff']))) if not bad else {'n': 0, 'bad': []}
    return {'n': len(ask) + len(mine) + r['n'], 'bad': bad + [['', '', '', x] for x in r['bad']], 'low': r.get('low', 99), 'kinds': ['%d themes with a number' % len(mine)]}
def plain(p):
    bad, n = [], 0
    for what, media in (('on paper', {'media': 'print'}), ('in High Contrast', {'features': [{'name': 'forced-colors', 'value': 'active'}]})):
        p.call('Emulation.setEmulatedMedia', media)
        for t in ('graphite-brass', 'dark-blue', 'terminal', 'default'): p.ev('setTheme(%s); 1' % J(t)); r = p.ev('riPlain()'); n += r['n']; bad += [[t, '', what, x] for x in r['bad']]
        p.call('Emulation.setEmulatedMedia', {'media': '', 'features': []})
    return {'n': n, 'bad': bad}
def mouse(p, script):   # four full blocks as the words: the middle of the picture is the color itself
    bad, n = [], 0
    for t in ('graphite-brass', 'dark-blue', 'terminal', 'light-sepia', 'default'):
        p.ev('setTheme(%s); 1' % J(t)); box = p.ev('riAt("red")'); x, y = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2; seen = []   # (each theme has its own font)
        for at in ((3, 3), (x, y + 2)):
            p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': at[0], 'y': at[1]}); time.sleep(.25); im = p.photo(); seen.append((im.getpixel((int(x), int(y))), p.ev('riFill()'), p.ev('getComputedStyle(_RI).color')))
        (r, rf, _), (h, hf, c) = seen; n += 4; near = lambda u, v: max(abs(i - j) for i, j in zip(u, v)) <= 36   # (Terminal has scan lines over it)
        if not near(r, (255, 0, 0)) or not near(rf, (255, 0, 0)): bad.append([t, '', 'at rest', 'painted %s, not red' % (r,)])
        if near(h, (255, 0, 0)): bad.append([t, '', 'under the pointer', 'still plain red'])
        if not near(h, hf): bad.append([t, '', 'under the pointer', 'painted %s, worked out as %s' % (h, hf)])
        if c != 'rgb(255, 0, 0)': bad.append([t, '', 'under the pointer', 'the color itself is %s' % c])
        for k in ('pnb-find', 'pnb-find-cur', 'pnb-filter') if t in ('dark-blue', 'light-sepia') else ():   # a word the Find bar or the filter has found keeps the color of a find
            got = []
            for on in (False, True): p.ev('riFound(%s, %s); 1' % (J(k), J(on))); time.sleep(.15); got.append(p.photo().getpixel((int(x), int(y))))
            n += 1
            if not near(*got) or near(got[0], (255, 0, 0)): bad.append([t, '', 'a found word', '%s: painted %s at rest, %s under the pointer' % (k, *got)])
        p.ev('riFound(); 1')
    p.ev('(0, eval)(%s); 1' % J(script))   # and copying: the browser copies the words one has selected as they are drawn at that moment
    for t in ('dark-blue', 'default'):
        p.ev('setTheme(%s); 1' % J(t)); box = p.ev('riAt("red")'); p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': (box[0] + box[2]) / 2, 'y': (box[1] + box[3]) / 2}); time.sleep(.25); r = p.ev('riCopied()'); n += 5; red = '255,0,0'
        if not r['over'] or r['before'][1] == red: bad.append([t, '', 'copied words', 'the pointer is not on the row: %s' % r])
        if r['during'] != [red, red]: bad.append([t, '', 'copied words', 'they are copied in the shade they have on that row: %s' % r['during']])
        if r['after'] != r['before'] or r['left'] or r['none'] or r['ours']: bad.append([t, '', 'copied words', 'something stays, or the copy is not the browser\'s own: %s' % r])
    for t in ('dark-blue', 'graphite-brass', 'light-sepia', 'default'):   # a table of a report's own in a cell: the pointer is on its row as well
        for css, html, sel in (('', '<table style="color: green"><tbody><tr><td>words</td></tr></tbody></table>', 'td'), ('color: red', '<table><tbody><tr><td>words</td></tr></tbody></table>', 'td')):
            p.ev('setTheme(%s); 1' % J(t)); x, y = p.ev('riPut(%s, %s, %s)' % (J(css), J(html), J(sel))); p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y}); time.sleep(.25); r = p.ev('riSeen()'); n += 1
            if not r['over'] or not r['row'] or r['r'] < 4.5: bad.append([t, '', 'a table in a cell', ('%.2f:1 under the pointer' % r['r'] if r['over'] and r['row'] else 'the pointer is not on it') + ': %s' % r])
    for t in ('dark-blue', 'default'):   # words that are dragged out of the row: what the browser hands over, caught before it leaves the page
        for css, html, sel in (('color: red', 'Overdue by <b>12 days</b>', None), ('', '<b style="color: green">Overdue</b> by 12 days', 'b')):
            p.ev('setTheme(%s); 1' % J(t)); x, y = p.ev('riPut(%s, %s, %s)' % (J(css), J(html), J(sel))); p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y}); time.sleep(.2); r = p.ev('riSeen()'); p.ev('riSelect()'); h = dragged(p, x, y); p.ev('getSelection().removeAllRanges(); 1'); n += 1
            if not r['over'] or r['f'] == r['c'] or not h or 'Overdue' not in h or not re.search(r'(?<![-\w])color: *(rgb\((255, 0, 0|0, 128, 0)\)|red|green)', h): bad.append([t, '', 'dragged words', 'nothing measured: %s, %s' % (r, (h or '')[:200])])
            elif re.search('text-fill-color|--pnb-(ruled|lit)', h): bad.append([t, '', 'dragged words', 'they are handed over in the shade they have on that row: %s' % re.findall(r'(?:-webkit-text-fill-color|--pnb-(?:ruled|lit))[^;"]*', h)[:2]])
    return {'n': n, 'bad': bad}
def tall(p):   # on a pivot's label that spans rows its row does not light up, and then its colored words are drawn as at rest
    bad, n = [], 0
    for t in ('dark-blue', 'graphite-brass', 'terminal', 'default'):
        p.ev('setTheme(%s); riTall(); 1' % J(t)); time.sleep(.2)
        for where, (x, y) in zip(('on the tall label', 'on a value'), p.ev('riTall()')):
            p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': 3, 'y': 3}); p.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y}); time.sleep(.25); r = p.ev('riShades()'); n += 1
            if not r['over'] or not r['of'] or r['tall'] or r['others'] != (r['of'] if where == 'on a value' else 0): bad.append([t, '', 'the pointer ' + where, '%(others)d of %(of)d colored cells in the shade, %(tall)d tall labels' % r + ('' if r['over'] else ' (it is not there)')])
    return {'n': n, 'bad': bad}
def dragged(p, x, y):
    p.call('Input.setInterceptDrags', {'enabled': True}); at = {'x': x, 'y': y, 'button': 'left', 'buttons': 1}; p.call('Input.dispatchMouseEvent', {**at, 'type': 'mousePressed', 'clickCount': 1}); got = None
    for i in range(1, 12):
        p.n += 1; me = p.n; p.ws.send(json.dumps({'id': me, 'method': 'Input.dispatchMouseEvent', 'params': {**at, 'type': 'mouseMoved', 'x': x + 4 * i, 'y': y + i}}))
        while not got:
            r = json.loads(p.ws.recv())
            if r.get('method') == 'Input.dragIntercepted': got = r['params']['data']
            if r.get('id') == me: break
        if got: break
    if got: p.call('Input.dispatchDragEvent', {'type': 'dragCancel', 'x': x + 20, 'y': y, 'data': got})
    p.call('Input.dispatchMouseEvent', {**at, 'type': 'mouseReleased', 'buttons': 0, 'clickCount': 1, 'x': x + 50, 'y': y + 12}); p.call('Input.setInterceptDrags', {'enabled': False}); return next((i['data'] for i in got['items'] if i['mimeType'] == 'text/html'), '') if got else ''
KNOWN = 2   # td.pnb-csel-active in a row a rule has filled (the one cell with the keyboard's focus), and Folio's links in a cell with a fill
def split(s, at):   # at the commas, or at what stands between two elements, outside of all brackets
    out, d, b = [], 0, ''
    for c in s:
        d += (c in '([') - (c in ')]')
        if d == 0 and c in at: out.append(b); b = ''
        else: b += c
    return [x.strip() for x in out + [b] if x.strip()]
def inside(c):   # what stands in the brackets of :is(), :not() and the like, and the element's own part without them
    out, own, d, b = [], '', 0, ''
    for x in c:
        if x == ')': d -= 1
        if d: b += x
        elif x == ')': out.append(b); b = ''
        else: own += x
        if x == '(': d += 1
    return out, own
def asks(sel):   # does it ask an element for its style attribute, and go on to another one from there? (of a chain in brackets, the last one is the element itself)
    for one in split(sel, ','):
        parts = split(one, ' \n\t>+~')
        for k, c in enumerate(parts):
            args, own = inside(c)
            if any(asks(x) for x in args) or k < len(parts) - 1 and ('[style' in own or any('[style' in split(y, ' \n\t>+~')[-1] for x in args for y in split(x, ','))): return True
    return False
def cost(s):   # in one pass; what is only for print does not count
    s = re.sub(r'"[^"\n]*"|\'[^\'\n]*\'', lambda q: re.sub(r'[^\w:#*-]', '_', q[0]), re.sub(r'/\*.*?\*/', '', s, flags=re.S)); at, stack, hits, n = 0, [], [], 0   # (a selector may hold ';' in quotes)
    for m in re.finditer(r'[{};]', s):
        t = s[at:m.start()].strip(); at = m.end()
        if m[0] == '{':
            stack.append(t)
            if '[style' in t and t[0] != '@' and not any(x.startswith('@media') and 'print' in x for x in stack):
                n += 1; hits += [' '.join(x.split())[:170] for x in split(t, ',') if asks(x) and re.search(r'resultsTable|groupedResults|pivotResult|\btd\b|\btr\b', x)]
        elif m[0] == '}' and stack: stack.pop()
    return {'n': n, 'bad': [['', '', '', 'asks for a style on the way to a cell: ' + h] for h in hits] if len(hits) > KNOWN else [], 'kinds': ['%d such' % len(hits)]}

if '--mutants' in a:
    from mutants import FAULTS; import mutants
    i = a.index('--mutants'); names = a[i + 1].split(',') if len(a) > i + 1 and not a[i + 1].startswith('--') else [n for n, f in FAULTS.items() if not FOX or f[3] not in ('plain', 'mouse', 'cost', 'numbers') and n not in mutants.EDGE]; t0 = time.time(); bad = 0
    if FOX: FAULTS = {n: (f[0], mutants.turn(f[1]), mutants.turn(f[2]), *f[3:]) for n, f in FAULTS.items()}
    def some(ns):
        global bad
        with Lab() as lab:
            for n in ns:
                sheet, old, new, part, name, theme, red = FAULTS[n]; page, source = 'harness.html', None
                if sheet == 'themes_config.php':
                    source = mutants.config(lab.t.d, app, n, old, new)
                    if part != 'numbers': page = mutants.themed(lab.t.d, n, source, window)
                elif sheet.endswith('.js'): source = mutants.script(app, n, sheet, old, new)
                else: page = lab.t.plant(n, sheet, old, new); source = window.rd(os.path.join(lab.t.d, n + '~' + os.path.basename(sheet))) if part == 'cost' else None
                js = next((j[2] for j in JOBS if j[0] == part and j[1] == name), None); js = js.replace('null)', J([theme]) + ')') if js and theme else js
                r = [' | '.join(str(v) for v in x[1:]) for x in lab.go(part, name, js, page, source)['bad']]; hit = [x for x in r if re.search(red, x)]; bad += not hit
                print('%s  %-18s %s' % ('caught' if hit else 'MISSED', n, hit[0][:170] if hit else 'red: %s' % [x[:110] for x in r][:3]), flush=True)
    with cf.ThreadPoolExecutor(lanes) as ex: [f.result() for f in [ex.submit(some, names[i::lanes]) for i in range(lanes) if names[i::lanes]]]
    print('%d faults, %d missed, %d s' % (len(names), bad, time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)

jobs = [j for j in JOBS if not only or j[0] in only.split(',')]; todo = list(jobs); t0 = time.time(); count, bad, errs, kinds, low, more = collections.Counter(), collections.defaultdict(list), [], collections.defaultdict(set), {}, collections.Counter()
def lane(_):   # one browser a lane, for one job after the other
    while todo:
        with Lab() as lab:
            while todo:
                try: part, name, js = todo.pop(0)
                except IndexError: return
                try: r = lab.go(part, name, js)
                except Exception as e: errs.append('%s, %s: %s' % (part, name, str(e)[:300])); break   # (a browser of its own for the next)
                count[part] += r['n']; bad[part] += [[name] + x for x in r['bad']]; kinds[part] |= set(r.get('kinds', [])); low[part] = min(low.get(part, 99), r.get('low', 99)); more[part, 'same'] += r.get('same', 0); more[part, 'turned'] += r.get('turned', 0)
with cf.ThreadPoolExecutor(lanes) as ex: list(ex.map(lane, range(min(lanes, len(jobs)))))
n = len(want) if want else 22; FLOOR = {'cell': 440 * n, 'row': 440 * n, 'own': 110 * n, 'real': 25 * n, 'numbers': 180, 'plain': 60, 'mouse': 56, 'cost': 20}; fail = len(errs)
CELLS = ['table value', 'table field text', 'table field date', 'table field pill', 'group value', 'pivot value', 'pivot label', 'pivot label tall', 'pivot total', 'pivot shut value', 'pivot shut label', 'pivot shut label count', 'table value, dark', 'pivot value, dark']
MUST = {'cell': CELLS, 'row': CELLS, 'own': ['words in a list', "a comparison's changed value", 'a row just jumped to', 'a pasted row', 'a bar', 'its arrow', 'its note icon', "an innermost label's note icon", 'a label just jumped to', 'a rewritten label with a color', 'a nested table', 'a selected cell',
       'a chip in colored words', 'a field in colored words', 'a background in a block', 'a link with a color', 'a drawing with a color', 'the words beside it', 'words with a class in a colored row', 'a background in a colored row', 'the value as it is now', 'the value before', 'the value after', 'a color in capitals', 'a colored word in capitals', 'a colored table by hand', 'a colored row in a table by hand', 'a table by hand in a colored block', 'a table by hand in an ordinary cell']}
for p in ('cell', 'row', 'own', 'real', 'numbers', 'plain', 'mouse', 'cost'):
    if not any(j[0] == p for j in jobs): continue
    by = collections.defaultdict(list); [by[' | '.join(str(v) for v in (x[0], *x[2:4]))].append((x[1], x[4])) for x in bad[p]]
    short = ['only %d checks, not %d' % (count[p], FLOOR[p])] * (count[p] < FLOOR[p]) + ['%s: not there' % k for k in MUST.get(p, []) if k not in kinds[p]] + ['only %d colors %s' % (more[p, k], w) for k, w in (('same', 'that read there already'), ('turned', 'that had to change')) if p in ('cell', 'row') and not want and more[p, k] < 60 * n]
    fail += len(by) + len(short); print('%-8s %5d checks%s: %s' % (p, count[p], ', lowest %.2f:1' % low[p] if low.get(p, 99) < 99 else '', 'as it should be' if not by and not short else '%d RED' % (len(by) + len(short))))
    for x in short: print('FAIL %s: %s' % (p, x))
    for k, v in list(by.items())[:40]: print('FAIL %s: %s: %s' % (p, k, '; '.join('%s %s' % x for x in v[:2])[:330] + (' and %d more themes' % (len(v) - 2) if len(v) > 2 else '')))
for e in errs: print('FAIL ' + e)
print('TOTAL pass=%d fail=%d, %d s' % (sum(count.values()) - sum(map(len, bad.values())), fail, time.time() - t0)); print('RESULT: ' + ('RED' if fail or not jobs else 'GREEN')); sys.exit(1 if fail or not jobs else 0)
