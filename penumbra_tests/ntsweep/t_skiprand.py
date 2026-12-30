# Random skip conditions (2026-12-25, setaside), each with the answer worked out here from the rows and from its own tree: patterns with a recipient's values,
# ranges, {ANOTHER COLUMN}, parts of a date, copies, a nested column by both names, percents, words of one of two columns, days against today; "contains" and
# patterns in every kind of column, which may have no answer where a cell could be meant in another writing (24-DEC-26 by /2026/, In Review by "Review In"): near() says which those are.
# A condition that is TRUE and should not be holds a mail back without a word: none may be. No answer (null) is safe, and must stay rare.
#   py -3 t_skiprand.py <build> [conditions a round] [first seed] [rounds]        --show: what got no answer, too
import collections, datetime, json, os, random, re, subprocess, sys, unicodedata
H = os.path.dirname(os.path.abspath(__file__)); sys.stdout.reconfigure(encoding='utf-8'); SHOW = '--show' in sys.argv; A_ = [x for x in sys.argv[1:] if x != '--show']
build = A_[0].replace('\\', '/'); N = int(A_[1]) if len(A_) > 1 else 3000; SEED = int(A_[2]) if len(A_) > 2 else 9100; ROUNDS = int(A_[3]) if len(A_) > 3 else 3
OUT = os.environ.get('NT_OUT') or __import__('tempfile').gettempdir(); PHPD = (os.environ.get('NT_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
PHP = [os.path.join(PHPD, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(PHPD, 'ext').replace('\\', '/'), '-d', 'extension=mbstring', '-d', 'memory_limit=1024M']
r = random.Random(SEED); ch = r.choice; T = datetime.date.today(); D = datetime.timedelta; ONLY = None
def cell(v):   # a cell as query.php writes it: encoded, a project's number as a link
    if not isinstance(v, str) or v.startswith('@@'): return v
    return v.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;').replace("'", '&#039;')
CODES = ['1402', '140201', '14', '0601', '06', '2214', '1402', '']; DEP = ['Law', "Dean's Office", 'R&D', 'Law (Ext)', '', 'Law']; ST = ['Open', 'New', 'Closed', 'In Review', '', 'Open']
FM = {'us': lambda d: '%d/%d/%d' % (d.month, d.day, d.year), 'ora': lambda d: d.strftime('%d-%b-%y').upper(), 'iso': lambda d: d.strftime('%Y-%m-%d')}
MO = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(); DW = 'Mon Tue Wed Thu Fri Sat Sun'.split()
low = lambda s: ''.join(x for x in unicodedata.normalize('NFKD', s) if not unicodedata.combining(x)).lower()
OP = {'=': lambda a, b: a == b, '==': lambda a, b: a == b, '!=': lambda a, b: a != b, '<': lambda a, b: a < b, '>': lambda a, b: a > b, '<=': lambda a, b: a <= b, '>=': lambda a, b: a >= b}
WHO = [dict(ouc4d='1402', ouc2d='14', ouc6d='140201', dept="Dean's Office", oucs='1402|0601', lname="O'Brien", empl_status='A', pi_eligible=1), dict(ouc4d='0601', ouc2d='06', ouc6d='060101', dept='R&D', oucs='0601', lname='Lee', empl_status='T', pi_eligible=0),
       dict(ouc4d='2214', ouc2d='22', ouc6d='', dept='Law', oucs='', lname='', empl_status='A', pi_eligible=1)]
num = lambda v: ('%.4f' % v).rstrip('0').rstrip('.')
def mk():
    f1, f2 = ch(list(FM)), ch(list(FM)); pc = r.random() < .8; amt = r.random() < .4; out = []
    for i in range(ch([1, 2, 3, 5, 8])):
        n = ch([None, 0, 5, 7, 10, 12, 100, -3, 2.5]); m = n if r.random() < .3 else ch([None, 0, 5, 7, 10, 12, 100])
        d = None if r.random() < .15 else T + D(ch([-400, -200, -30, -1, 0, 1, 30, 200, 365])); s = d if r.random() < .2 else None if r.random() < .15 else T + D(ch([-400, -30, -1, 0, 1, 30]))
        p = ch([0, .5, 1, 12.5, 40, 50, 100, None]); sub = [(str(j + 1), ch([1, 5, 6, 9, 12])) for j in range(ch([0, 0, 1, 2, 3]))]; st = ch(ST)
        w = {'NUM': n, 'NUM2': m, 'DUE': d, 'START': s, 'PCT': p, 'SUB': sub, 'CODE': ch(CODES), 'DEPT': ch(DEP), 'STATUS': st, 'STAT2': st if r.random() < .4 else ch(ST)}
        mo = lambda v: '' if v is None else '-$%s' % '{:,.2f}'.format(-v) if v < 0 else '${:,.2f}'.format(v)
        out.append(dict({'_': w, 'ID': 'A-%d' % (i + 1)}, NUM=mo(n) if amt else '' if n is None else num(n), NUM2='' if m is None else num(m), DUE='' if d is None else FM[f1](d), START='' if s is None else FM[f2](s),
                        PCT='' if p is None else num(p) + ('%' if pc else ''), CODE=w['CODE'], DEPT=w['DEPT'], STATUS=st, STAT2=w['STAT2'], ACTIVE='@@JSON' + json.dumps([{'PT': a, 'QTY': str(b)} for a, b in sub]) if sub else ''))
    return out
SETS = {'s%d' % i: mk() for i in range(30)}
fy = lambda d: d.year + (d.month >= 7)
def q(t):
    o = ['"%s"' % t] if '"' not in t else []; o += ["'%s'" % t] if "'" not in t else []; o += [t] if re.fullmatch(r'\w+', t) and not t.isdigit() else []; return ch(o)
def dt(d): return ch([d.strftime('%m/%d/%Y'), FM['us'](d), FM['iso'](d), FM['ora'](d), "'%s'" % FM['us'](d)] + (['today%+d' % (d - T).days if d != T else 'today', 'now()' if d == T else 'today %s %d' % ('-' if d < T else '+', abs((d - T).days))] if abs((d - T).days) < 60 else []))
def ways(v, t):   # how else a cell's value is written: on the page, by another database, by hand
    if isinstance(v, datetime.date): return [FM[k](v) for k in FM] + [v.strftime(x) for x in ('%m/%d/%Y', '%m/%d/%y', '%B %Y', '%b %Y', '%d-%b-%Y', '%Y/%m/%d', '%B %d, %Y')] + ['%d/%d/%02d' % (v.month, v.day, v.year % 100), '%s %d, %d' % (v.strftime('%B'), v.day, v.year)]
    if isinstance(v, (int, float)): return [num(v), '$' + num(v)] + (['{:,.2f}'.format(v), '%.2f' % v] if '.' in t or v % 1 else [])   # 5.00 only for who asks for a point: 0 is not in 5
    return [v]
letters = lambda t: re.sub(r'[^a-z0-9]+', '', low(t))
parts = lambda t: re.findall(r'[a-z0-9]+', low(t))
def near(t, raw, v):   # not there as it is typed, and there in another writing: a value's, or the words with other signs between them or in another order; an empty cell by "Blank"
    if v is None or v == '': return letters(t) in ('blank', 'empty', 'none')
    if any(low(t) in low(x) for x in ways(v, t)): return True
    if not isinstance(v, str): return False
    W, a, b = re.split(r'\s+', v), parts(t), parts(v)
    if (len(letters(t)) > 3 or not letters(t).isdigit()) and any(letters(t) == letters(' '.join(W[i:j])) for i in range(len(W)) for j in range(i + 1, len(W) + 1)): return True
    return len(a) > 1 and any(all(x in b[i:i + len(a) + 2] for x in a) for i in range(len(b)))
def looked(rows, ne):
    """COL contains a text, or COL = /it/"""
    c = ch(['DUE', 'START', 'NUM', 'NUM2', 'DEPT', 'STATUS', 'CODE']); have = [w['_'][c] for w in rows if w['_'][c] not in (None, '')]; v = ch(have) if have and r.random() < .7 else None
    if c in ('DUE', 'START'): d = v or T + D(777); t = ch([str(d.year), MO[d.month - 1], d.strftime('%B'), '%d/%d/%d' % (d.month, d.day, d.year), d.strftime('%d-%b'), d.strftime('%Y-%m'), 'TBD', str(d.day)])
    elif c in ('NUM', 'NUM2'): t = ch([num(v), '%.2f' % v, '{:,.2f}'.format(v)] if v is not None else ['33', '1,250', '0.45', '99.00', 'N/A'])
    elif c == 'CODE': t = v[:ch([2, 3, 4])] if v else ch(['99', '1501', '4021', '60', '20'])
    else: t = ch([v, v.lower(), v.replace(' ', '-'), v.replace(' ', ''), v.replace("'", ''), v[:3].strip(), v.split(' ')[-1], ' '.join(reversed(v.split(' ')))] if v else ['Zebra', 'Rev', 'aw o', 'nre', 'Late one'])
    raw = [w[c] for w in rows]; T_ = [t]; there = lambda x: any(low(y) in low(x) for y in T_)
    if '/' in t or "'" in t or r.random() < .5:
        say, pat = '%s contains %s' % (c, q(t) if r.random() < .6 or not re.fullmatch(r"[\w-]+( [\w-]+)*", t) else t), False
    else:   # one of them, or two: /Open|Pre-Award/, /^(?:Open|Blank)$/ is asked in t_ints.php
        T_ += [ch(['Blank', 'Review In', 'Ext Law', 'Zebra', 'Law', '1402', '26'])] if r.random() < .3 else []
        e = '|'.join(re.sub(r'([.$()|])', r'\\\1', y) for y in T_); say, pat = '%s %s /%s/' % (c, '!=' if ne else '=', '(%s)' % e if r.random() < .3 else e), True
    miss = [not there(x) and any(near(y, x, w['_'][c]) for y in T_) for x, w in zip(raw, rows)]
    if any(miss) and (pat or not any(there(x) for x in raw)): return say, None, 'seen another way'
    at = {id(w['_']): there(w[c]) for w in rows}; return say, (lambda w, s: at[id(w)] != (ne and pat)), 'pattern' if pat else 'contains'
def atom(who, rows):
    """text, test(row's values, sub row) , kind"""
    k = ch(['pat', 'pat', 'whole', 'var', 'range', 'col', 'col', 'part', 'part', 'copies', 'nest', 'nest', 'pct', 'pct', 'word', 'day', 'num', 'looked', 'looked', 'looked'])
    ne = r.random() < .3; op = '!=' if ne else ch(['=', '=='])
    if k == 'looked': return looked(rows, ne)
    if k == 'pat':
        t = ch(['^{OUC4D}', '^{OUC2D}', '{OUC2D}$', '^{ouc4d}$', '{OUC4D}|{OUC2D}01$', '^14', '01$', '^(14|06)', '^{OUCS}', '[0-9]{4}', '^{OUC6D}'])
        v = re.sub(r'\{(\w+)\}', lambda m: ('(?:%s)' % who['oucs'] if who['oucs'] else 'NOBODY') if m[1].upper() == 'OUCS' else (re.escape(str(who.get(m[1].lower(), ''))) if m[1].isalpha() or m[1][0] in 'Oo' else m[0]) or 'NOBODY', t)
        return 'CODE %s /%s/' % (op, t), (lambda w, s: (re.search(v, w['CODE']) is not None) != ne) if 'NOBODY' not in v else None, k
    if k == 'whole':
        c, t, v = ch([('CODE', '{OUC4D}', who['ouc4d']), ('DEPT', '{DEPT}', who['dept']), ('DEPT', 'Law', 'Law'), ('CODE', '1402', '1402')]); return '%s %s //%s//' % (c, op, t), (lambda w, s: (low(w[c]) == low(v)) != ne), k
    if k == 'var':
        c, t = ch([('CODE', 'OUC4D'), ('DEPT', 'DEPT'), ('CODE', 'OUC2D'), ('CODE', 'OUC6D')]); v = who[t.lower()]; u = ch(['{%s}', "'{%s}'", '"{%s}"', '{ %s }']) % t
        return '%s %s %s' % (c, op, u), (lambda w, s: (low(w[c]) == low(v)) != ne) if v else (lambda w, s: (w[c] == '') != ne), k
    if k == 'range':
        a, b = sorted(r.sample([0, 1, 5, 6, 7, 10, 12, 50, 100], 2)); return 'NUM %s %s' % (op, ch(['%d-%d', '%d - %d']) % (a, b)), (lambda w, s: (w['NUM'] is not None and a <= w['NUM'] <= b) != ne), k
    if k == 'col':
        c, e = ch([('NUM', 'NUM2'), ('DUE', 'START'), ('STATUS', 'STAT2'), ('NUM2', 'NUM')]); o = op if c == 'STATUS' else ch(['=', '!=', '<', '>', '<=', '>='])
        def t(w, s):
            x, y = w[c], w[e]
            if isinstance(x, str): return OP[o](low(x), low(y))
            if x is None or y is None: return (x is None and y is None) == (o in ('=', '==')) if o in ('=', '==', '!=') else False
            return OP[o](x, y)
        return '%s %s %s' % (c, o, ch(['{%s}', '{%s}', '{ %s }']) % e), t, k
    if k == 'part':
        c = ch(['DUE', 'START']); have = [w['_'][c] for w in rows if w['_'][c]] or [T]; d = ch(have) if r.random() < .8 else T + D(77)
        p, f = ch([('year', lambda d: str(d.year)), ('fy', lambda d: 'FY%02d' % (fy(d) % 100)), ('month', lambda d: MO[d.month - 1]), ('ym', lambda d: '%s %d' % (MO[d.month - 1], d.year)), ('quarter', lambda d: 'Q%d' % ((d.month + 2) // 3)), ('dow', lambda d: DW[d.weekday()])])
        t = f(d)
        if p in ('year', 'ym', 'fy') and r.random() < .3:
            o = ch(['<', '>', '<=', '>=']); g = {'year': lambda d: d.year, 'fy': fy, 'ym': lambda d: (d.year, d.month)}[p]; return '%s:%s %s %s' % (c, p, o, t if p != 'ym' else "'%s'" % t), (lambda w, s: w[c] is not None and OP[o](g(w[c]), g(d))), k
        return '%s:%s %s %s' % (c, p, op, t if ' ' not in t and r.random() < .6 else "'%s'" % t), (lambda w, s: (w[c] is not None and f(w[c]) == t) != ne), k
    if k == 'copies':
        c = ch(['CODE', 'STATUS']); o = ch(['>', '=', '>=', '<']); n = ch([1, 2, 3]); cnt = collections.Counter(low(w['_'][c]) for w in rows if w['_'][c]); return '%s:copies %s %d' % (c, o, n), (lambda w, s: OP[o](cnt[low(w[c])] if w[c] else 0, n)), k
    if k == 'nest':
        o = ch(['=', '<', '>', '<=', '>=']); n = ch([1, 5, 6, 8, 12]); return '%s %s %d' % (ch(['QTY', 'ACTIVE.QTY', 'active.qty', '{QTY}', '{ACTIVE.QTY}']), o, n), (lambda w, s: s is not None and OP[o](s[1], n)), k
    if k == 'pct':
        o = ch(['=', '!=', '<', '>', '<=', '>=']); n = ch([0, .5, 1, 12.5, 40, 50, 100]); return 'PCT %s %s' % (o, num(n) + ch(['%', '%', ''])), (lambda w, s: w['PCT'] is not None and OP[o](w['PCT'], n) if o != '!=' else w['PCT'] != n), k
    if k == 'word':
        v = ch([x for x in ST if x]); u = ' '.join(reversed(v.split(' '))) if r.random() < .3 else v   # Review In, where In Review is: nothing to say of it
        return 'STATUS %s %s' % (op, q(u)), None if u != v and any(w['STATUS'] == v for w in rows) else (lambda w, s: (low(w['STATUS']) == low(u)) != ne), k if u == v else 'seen another way'
    if k == 'day':
        c = ch(['DUE', 'START']); d = T + D(ch([-400, -30, -1, 0, 1, 30, 200])); o = ch(['=', '!=', '<', '>', '<=', '>=']); return '%s %s %s' % (c, o, dt(d)), (lambda w, s: OP[o](w[c], d) if w[c] is not None else o == '!='), k
    o = ch(['=', '!=', '<', '>', '<=', '>=']); n = ch([0, 5, 7, 10, -3, 2.5]); return 'NUM %s %s' % (o, num(n)), (lambda w, s: OP[o](w['NUM'], n) if w['NUM'] is not None else o == '!='), k
def cond(who, rows):
    n = ch([1, 1, 1, 2, 2, 3]); w = ch(['and', 'or']); A = [atom(who, rows) for _ in range(n)]
    if n == 3 and r.random() < .6:
        w2 = 'or' if w == 'and' else 'and'; t = '(%s %s %s) %s %s' % (A[0][0], w2, A[1][0], w, A[2][0]); tree = (w, [(w2, A[:2]), A[2]])
    else: t = (' %s ' % w).join(ch([a[0], a[0], '(%s)' % a[0]]) for a in A); tree = (w, A)
    def ev(x, v, s):
        if isinstance(x[1], list): L = [ev(y, v, s) for y in x[1]]; return all(L) if x[0] == 'and' else any(L)
        return x[1](v, s)
    return t, None if any(a[1] is None for a in A) else (lambda v, s: ev(tree, v, s)), [a[2] for a in A]
def right(rows, fn, col, f, kinds):
    """what the call comes to, or None: nothing to say it of; 'null': its text cannot be put into words here"""
    if f is None and kinds: return 'null'
    nest = 'nest' in kinds or col == 'QTY'; units = []
    for w in rows:
        for s in (w['_']['SUB'] if nest and w['_']['SUB'] else [None]):
            if f is None or f(w['_'], s): units.append((w['_'], s))
    if fn == 'count': return len(units)
    if col != 'QTY' and nest:   # each row once
        seen = []; [seen.append(u) for u in units if not any(u[0] is x[0] for x in seen)]; units = seen
    V = [u[1][1] if u[1] else None for u in units] if col == 'QTY' else [u[0][col] for u in units]; V = [v for v in V if v is not None and v != '']
    if fn == 'distinct': return len(set(V))
    if fn == 'sum': return sum(V)
    if not V: return None
    return {'avg': lambda: sum(V) / len(V), 'min': lambda: min(V), 'max': lambda: max(V)}[fn]()
def conditions():
    P, KIND = [], []
    while len(P) < N:
        st = ch(list(SETS)); rows = SETS[st]; who = ch(WHO); fn = ch(['count', 'count', 'count', 'count', 'sum', 'avg', 'min', 'max', 'distinct']); col = None if fn == 'count' else ch(['STATUS', 'CODE']) if fn == 'distinct' else ch(['NUM', 'NUM2', 'PCT', 'QTY', 'DUE'] if fn in ('min', 'max') else ['NUM', 'NUM2', 'PCT', 'QTY'])
        t, f, kinds = cond(who, rows)
        if ONLY and ONLY not in kinds: continue
        if 'copies' in kinds and len(kinds) > 1: continue   # counted over what the other parts keep: another matter
        v = right(rows, fn, col, f, kinds); call = 'count(%s)' % t if fn == 'count' else '%s(%s, %s)' % (fn, ch([col, col, '{%s}' % col]) if col != 'QTY' else ch(['QTY', 'ACTIVE.QTY']), t)
        o = ch(['=', '!=', '>', '<', '>=', '<=', '==']); base = v if isinstance(v, (int, float)) else ch([0, 5]);
        if isinstance(v, datetime.date): d = v + D(ch([0, 0, 1, -1, 30])); cmp_, w = dt(d), OP[o](v, d)
        else:
            n = ch([base, base, 0, base + 1, base - 1, 5]) if fn in ('count', 'distinct') else ch([round(base, 2), 0, round(base) + 1, round(base) - 1, 50]); cmp_ = num(n) + ('%' if col == 'PCT' and r.random() < .5 else ''); w = None if v in (None, 'null') else OP[o](round(v, 9), n)
        txt = '%s %s %s' % (call, o, cmp_) if r.random() < .8 else '(%s %s %s)' % (call, o, cmp_)
        P.append((txt, 'null' if w is None else 'TRUE' if w else 'false', st, who, v)); KIND.append(sorted(set(kinds)))
    return P, KIND
def ask(P):
    f = '%s/skiprand_%d' % (OUT.replace('\\', '/'), os.getpid())
    J = {k: [{a: cell(b) for a, b in w.items() if a != '_'} for w in rows] for k, rows in SETS.items()}
    json.dump({'sets': J, 'cases': [{'set': c[2], 'cond': c[0], 'who': c[3]} for c in P]}, open(f + '.json', 'w', encoding='utf-8'))
    p = subprocess.run(PHP + [H.replace('\\', '/') + '/t_skiprand.php', build, f + '.json', f + '.out'], capture_output=True)
    if not os.path.exists(f + '.out'): print('BUG  skip RAN  ' + (p.stdout + p.stderr).decode('utf-8', 'replace')[-600:]); sys.exit(1)
    R = json.load(open(f + '.out', encoding='utf-8')); os.remove(f + '.json'); os.remove(f + '.out'); return R
bad = 0
def ok(name, good, why=''):
    global bad; bad += not good; print(('ok   ' if good else 'BUG  ') + 'skip ' + name + ('' if good else '  ' + why))
FEW = {'nest': .65, 'pct': .65, 'var': .7, 'whole': .7}   # what may stay unread: a share of the conditions with such a part in it
for k in range(ROUNDS):
    if k: r.seed(SEED + k); SETS.clear(); SETS.update({'s%d' % i: mk() for i in range(30)})
    P, KIND = conditions(); R = ask(P); by = collections.defaultdict(collections.Counter); wrong = {'TRUE': [], 'false': []}; php = []; two = []
    for (t, w, st, who, v), ks, a in zip(P, KIND, R):
        x = 'ok' if a[0] == w else 'null' if a[0] == 'null' else 'wrong'
        for y in ks or ['no condition']:
            if y != 'seen another way': by[y][x] += 1
        say = '%s | should be %s | %s comes to %s | %s | rows %s' % (a[2], w, '+'.join(ks), v, st, [{x: y for x, y in q_.items() if x != '_' and (x in t.upper() or x == 'ACTIVE' and 'QTY' in t.upper())} for q_ in SETS[st]][:4])
        if x == 'wrong': wrong[a[0] if a[0] in wrong else 'false'].append(say)
        if a[1]: php.append(t + ' ' + a[1][0])
        if a[0] == 'null' and len(a[3].split('\n')) != 1: two.append(t + ' | ' + a[3])
        if SHOW and x == 'null' and w != 'null': print('     no answer: %s   %s' % (a[2], a[3]))
    for w in ('TRUE', 'false'): ok('%d: %d conditions, none %s by mistake' % (SEED + k, len(P), w), not wrong[w], '%d: %s' % (len(wrong[w]), ' || '.join(wrong[w][:3])))
    # (2026-12-28, lastquote) each with a name in it once more, as the calls in a report are typed: 'Dean\'s Office'. The same answer, or none where there was none
    B_ = lambda t: re.sub(r""""Dean's Office"|'Dean''s Office'""", lambda m: "'Dean" + chr(92) + "'s Office'", t); Q = [(x, y) for x, y in zip(P, R) if B_(y[2]) != y[2]]
    other = ['%s: %s, not %s' % (z[2], z[0], y[0]) for (x, y), z in zip(Q, ask([(B_(y[2]),) + x[1:] for x, y in Q])) if z[0] != y[0]]
    ok('%d: %d with a mark behind a %s, as without' % (SEED + k, len(Q), chr(92)), len(Q) * 200 >= N and not other, '%d of %d: %s' % (len(other), len(Q), ' || '.join(other[:3])))
    ok('%d: PHP has nothing to say' % (SEED + k), not php, '; '.join(php[:3])); ok('%d: no answer is one line in the log' % (SEED + k), not two, '; '.join(two[:2]))
    for y in sorted(by):
        n = sum(by[y].values()); ok('%d: %s, %d of %d answered' % (SEED + k, y, n - by[y]['null'], n), n - by[y]['null'] >= FEW.get(y, .75) * n, 'fewer than there were')
print(('RED' if bad else 'GREEN') + ' %d rounds' % ROUNDS); sys.exit(1 if bad else 0)
