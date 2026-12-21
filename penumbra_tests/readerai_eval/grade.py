"""readerai eval: the grader (eval_plan.md, "How each answer is graded").

Free and the same every time, except the judge (judge_request), which run.py sends to Sonnet 5.5.

What it copies from the page, so an answer is scored as the reader would get it:
  - the panel's check of the steps (js/penumbra_actions.js check): a step that is not available now, walking the view
    as each step changes it (page_check); run.py re-asks the fallback model as the panel does (penumbra_reader_ai.js)
  - the filter box's rewrite of a condition (penumbra_actions.js filterCond: search_builder.js reverseParseCondition and
    conditionToSyntax), then Penumbra's own search engine (penumbra_search.php, through filters.php) over the values
    captured from the page (contexts/<report>_values.json), to say what each condition keeps
  - the panel's value check (valuesCheck: a value no row holds stops the steps) and its picks (near)
What it does not copy: the grouping and pivot modules' own checks of a spec, and the action list's checks of a step's
settings (a column not shown, a pager size the page lacks). The one-time page check (free, in Chrome, the AI stubbed)
confirms the code agrees with the page.
"""
import json, os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PHP_HOME = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
WEBROOT = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'

def php_cmd(script, *args):
    # extension_dir with forward slashes: an ini value read \\host as an escaped \host and found no extension
    return [os.path.join(PHP_HOME, 'php.exe'), '-n', '-d', 'extension_dir=' + PHP_HOME.replace('\\', '/') + '/ext',
            '-d', 'extension=mbstring', os.path.join(HERE, script)] + list(args)

U = lambda s: str(s or '').upper()

# ------------------------------------------------------------------ the filter box's grammar, as the page writes it
def scan_top(t):
    """(i, depth) for every character of t outside a quoted value and a {braced name} (penumbra_actions.js scanTop)."""
    q, depth, brace = '', 0, 0
    for i, c in enumerate(t):
        if q:
            if c == q: q = ''
            continue
        if c in '"\'' and (i == 0 or re.match(r'[\s(=<>!]', t[i - 1])):
            q = c; continue
        if c == '{': brace += 1; continue
        if c == '}':
            if brace: brace -= 1
            continue
        if brace: continue
        if c == '(': depth += 1
        elif c == ')' and depth: depth -= 1
        yield i, depth, c

def top_split(t):
    parts, joins, frm, low = [], [], 0, t.lower()
    for i, depth, _c in scan_top(t):
        if i < frm or depth: continue
        m = re.match(r'\s+(and|or)\s+', low[i:])
        if m:
            parts.append(t[frm:i].strip()); joins.append(t[i:i + len(m.group(0))].strip()); frm = i + len(m.group(0))
    parts.append(t[frm:].strip())
    return parts, joins

def wrapped(t):
    if not t.startswith('('): return False
    at = -1
    for i, depth, c in scan_top(t):
        if at < 0 and c == ')' and not depth: at = i
    return at == len(t) - 1

def leaves_of(t, out=None):
    out = [] if out is None else out
    parts, _ = top_split(t)
    if len(parts) > 1:
        for p in parts: leaves_of(p, out)
    elif wrapped(t): leaves_of(t[1:-1].strip(), out)
    else: out.append(t)
    return out

def unquote(v):
    v = str(v or '')
    return v[1:-1] if len(v) >= 2 and v[0] == v[-1] and v[0] in '"\'' else v

META = '.*+?^${}()|[]'

def _decode_lit(s):
    """search_builder.js decodeRegexLiteral."""
    out, i = '', 0
    while i < len(s):
        ch = s[i]
        if ch != '\\': out += ch; i += 1; continue
        nxt = s[i + 1] if i + 1 < len(s) else ''
        if nxt == '\\' or (nxt and nxt in META): out += nxt; i += 2
        elif s[i + 1:i + 4] == 'x2F': out += '/'; i += 4
        else: out += ch; i += 1
    return out

def _body_literal(body):
    i = 0
    while i < len(body):
        ch = body[i]
        if ch == '\\':
            if body[i + 1:i + 4] == 'x2F': i += 4; continue
            if i + 1 >= len(body) or body[i + 1] not in META: return False
            i += 2; continue
        if ch in META: return False
        i += 1
    return True

def _multi(inner):
    """search_builder.js detectMultiValueAlternation: /^(?:a|b)$/ -> {kind, values}, or None."""
    if not inner: return None
    hs, he = inner[0] == '^', inner[-1] == '$'
    body = inner[1:] if hs else inner
    if he: body = body[:-1]
    m = re.match(r'^\(\?:(.+)\)$', body)
    if not m or '|' not in m.group(1): return None
    raw, parts, cur, i = m.group(1), [], '', 0
    while i < len(raw):
        ch = raw[i]
        if ch == '\\' and i + 1 < len(raw): cur += ch + raw[i + 1]; i += 2; continue
        if ch == '|': parts.append(cur); cur = ''
        else: cur += ch
        i += 1
    parts.append(cur)
    if len(parts) < 2: return None
    return {'values': [_decode_lit(p) for p in parts],
            'kind': 'equals' if (hs and he) else ('starts_with' if hs else ('ends_with' if he else 'contains'))}

def _literal_op(inner, negated):
    """search_builder.js literalRegexToOperator."""
    if not inner: return None
    hs, he = inner[0] == '^', inner[-1] == '$'
    body = inner[1:] if hs else inner
    if he: body = body[:-1]
    if not body or not _body_literal(body): return None
    v = _decode_lit(body)
    if hs and he: return {'operator': 'not_equals' if negated else 'equals', 'value': v}
    if not hs and not he: return {'operator': 'not_contains' if negated else 'contains', 'value': v}
    if negated: return None
    return {'operator': 'starts_with' if hs else 'ends_with', 'value': v}

def _rx(val):
    m = re.match(r'^/(.*)/$', val) or re.match(r'^/(.*)/[iI]$', val)
    return m.group(1) if m else None

def parse_op_value(s):
    """search_builder.js parseOperatorAndValue: {operator, value, values?} or None (a value list of /^(?:a|b)$/ as values)."""
    if not s: return None
    m = re.match(r'^contains\s+(.+)$', s, re.I)
    if m: return {'operator': 'contains', 'value': unquote(m.group(1).strip())}
    if re.match(r'^=\s*empty$', s, re.I): return {'operator': 'is_empty', 'value': ''}
    if re.match(r'^!=\s*empty$', s, re.I): return {'operator': 'is_not_empty', 'value': ''}
    for pat, op in ((r'^>=\s*(.+)$', 'gte'), (r'^<=\s*(.+)$', 'lte'), (r'^!=\s*(.+)$', 'not_equals'),
                    (r'^>\s*(.+)$', 'gt'), (r'^<\s*(.+)$', 'lt'), (r'^=\s*(.+)$', 'equals')):
        m = re.match(pat, s)
        if not m: continue
        val = m.group(1).strip()
        inner = _rx(val) if op in ('equals', 'not_equals') else None
        if inner is not None and op == 'equals':
            mv = _multi(inner)
            if mv: return {'operator': mv['kind'], 'value': '', 'values': mv['values']}
            return _literal_op(inner, False) or {'operator': 'regex', 'value': inner}
        if inner is not None and op == 'not_equals':
            mv = _multi(inner)
            if mv and mv['kind'] in ('equals', 'contains'):
                return {'operator': 'not_equals' if mv['kind'] == 'equals' else 'not_contains', 'value': '', 'values': mv['values']}
            return _literal_op(inner, True) or {'operator': 'not_regex', 'value': inner}
        return {'operator': op, 'value': unquote(val)}
    m = re.match(r'^!/(.*)/$', s) or re.match(r'^!/(.*)/[iI]$', s)
    if m: return {'operator': 'not_regex', 'value': m.group(1)}
    inner = _rx(s)
    if inner is not None:
        mv = _multi(inner)
        if mv: return {'operator': mv['kind'], 'value': '', 'values': mv['values']}
        if inner[:1] == '^' and inner[-1:] != '$': return {'operator': 'starts_with', 'value': _decode_lit(inner[1:])}
        if inner[-1:] == '$' and inner[:1] != '^': return {'operator': 'ends_with', 'value': _decode_lit(inner[:-1])}
        return {'operator': 'regex', 'value': inner}
    return None

def reverse_parse(fragment, cols):
    """search_builder.js reverseParseCondition, for a report's columns (no nested tables, no renamed toggles)."""
    if not fragment: return {'column': '', 'operator': 'contains', 'value': fragment}
    for col in sorted(cols, key=len, reverse=True):
        if col and len(fragment) > len(col) and fragment[len(col)] == ' ' and U(fragment[:len(col)]) == U(col):
            rem = fragment[len(col):].strip()
            p = parse_op_value(rem)
            if p: return dict(p, column=col)
            if rem: return {'column': col, 'operator': 'contains', 'value': unquote(rem)}
    m = re.match(r'^([\'"])(.*?)\1\s+(.*)', fragment, re.S)
    if m:
        rc = resolve(m.group(2), cols)
        if rc:
            p = parse_op_value(m.group(3).strip())
            if p: return dict(p, column=rc)
            if m.group(3).strip(): return {'column': rc, 'operator': 'contains', 'value': unquote(m.group(3).strip())}
    for rx in (r'^\{([^}]+)\}\s+', r'^(\S+)\s+'):
        m = re.match(rx, fragment)
        if not m: continue
        name, rem = m.group(1), fragment[len(m.group(0)):].strip()
        rc = resolve(name, cols)
        p = parse_op_value(rem)
        if p: return dict(p, column=rc or name)
        if rem and rc: return {'column': rc, 'operator': 'contains', 'value': unquote(rem)}
    p = parse_op_value(fragment)
    if p and p['operator'] != 'contains': return dict(p, column='')
    return {'column': '', 'operator': 'contains', 'value': fragment}

def resolve(name, cols):
    for c in cols:
        if U(c) == U(name): return c
    return ''

def known_col(col, cols):
    """penumbra_actions.js knownCol: the column as the box spells it, a bucket of one (FY:fy) as written, or ''."""
    if not col: return ''
    r = resolve(col, cols)
    if r: return r
    if ':' in col and resolve(col.rsplit(':', 1)[0], cols): return col
    return ''

def format_value(val):
    if ' ' in val or (not re.match(r'^[/\'"]', val) and (re.match(r'^(?:[<>=]|!=)', val) or '=' in val)):
        return '"' + val + '"' if ("'" in val and '"' not in val) else "'" + val + "'"
    return val

def format_col(c):
    return '{' + c + '}' if (re.search(r'\s', c) or re.search(r'[{}]', c)) else c

OPS = {'equals': '= ', 'not_equals': '!= ', 'gt': '> ', 'lt': '< ', 'gte': '>= ', 'lte': '<= '}
def encode_lit(v):
    """search_builder.js encodeRegexLiteral: the metacharacters escaped, a / as \\x2F."""
    return re.sub(r'([.*+?^${}()|\[\]\\])', r'\\\1', str(v)).replace('/', '\\x2F')

def condition_to_syntax(column, operator, value):
    """search_builder.js conditionToSyntax (the copies operators aside: '' for them)."""
    col, val = format_col(column) if column else '', str(value).strip()
    pre = col + ' ' if col else ''
    if operator == 'contains': return pre + format_value(val)
    if operator in OPS: return pre + OPS[operator] + format_value(val)
    if operator == 'not_contains': return pre + '!= /' + encode_lit(val) + '/'
    if operator == 'starts_with': return pre + '/^' + encode_lit(val) + '/'
    if operator == 'ends_with': return pre + '/' + encode_lit(val) + '$/'
    if operator == 'is_empty': return pre + '= empty'
    if operator == 'is_not_empty': return pre + '!= empty'
    if operator == 'regex': return pre + '/' + val + '/'
    if operator == 'not_regex': return pre + '!= /' + val + '/'
    return ''

def leaf_text(t, cols):
    p = reverse_parse(t, cols)
    vals = (p or {}).get('values') or []
    if not p or not p.get('operator') or len(vals) > 1 or (p.get('column') and not known_col(p['column'], cols)): return t
    return condition_to_syntax(p.get('column') or '', p['operator'], vals[0] if vals else (p.get('value') or '')) or t

def rewrite(t, cols):
    parts, joins = top_split(t)
    if len(parts) > 1:
        out = rewrite(parts[0], cols)
        for i in range(1, len(parts)): out += ' ' + joins[i - 1] + ' ' + rewrite(parts[i], cols)
        return out
    if wrapped(t): return '(' + rewrite(t[1:-1].strip(), cols) + ')'
    return leaf_text(t, cols) if t else t

def filter_cond(condition, cols):
    t = str(condition or '').strip()
    return rewrite(t, cols) if t else t

def or_wrap(t):
    return '(' + t + ')' if any(j.lower() == 'or' for j in top_split(t)[1]) else t

def filter_text(condition, box, cols):
    """The filter box once a filter step runs: its condition, joined to the box with and (the strip's fallback join)."""
    cond = filter_cond(condition, cols)
    if not cond: return None
    return or_wrap(box) + ' and ' + or_wrap(cond) if box else cond

def filter_leaves(condition, cols):
    """penumbra_actions.js filterLeaves: each condition on a column the box knows, as {text, column, operator, value}."""
    cond, out = filter_cond(condition, cols), []
    for x in leaves_of(cond) if cond else []:
        p = reverse_parse(x, cols)
        if p and p.get('operator') and known_col(p.get('column'), cols):
            out.append({'text': x, 'column': known_col(p['column'], cols), 'operator': p['operator'], 'value': p.get('value') or '',
                        'values': list(p.get('values') or [])})
    return {'cond': cond, 'leaves': out}

# ------------------------------------------------------------------ Penumbra's search engine (filters.php)
class Filters:
    """What a filter keeps on one report, asked of filters.php; answers kept for the run."""
    def __init__(self, columns, values):
        self.columns, self.values, self.cache = list(columns), values, {}

    def ask(self, texts):
        need = [t for t in dict.fromkeys(texts) if t not in self.cache]
        if need:
            p = subprocess.run(php_cmd('filters.php', os.path.join(WEBROOT, 'penumbra_search.php')),
                               input=json.dumps({'columns': self.columns, 'values': self.values, 'queries': need}),
                               capture_output=True, text=True, encoding='utf-8', timeout=120)
            if p.returncode != 0: raise RuntimeError('filters.php failed: ' + (p.stderr or p.stdout)[:400])
            for r in json.loads(p.stdout)['results']: self.cache[r['text']] = r
        return [self.cache[t] for t in texts]

    def one(self, text):
        return self.ask([text])[0]

# ------------------------------------------------------------------ the panel's check of the steps (availability)
PIVOT_ONLY = {'sort': 'sorting by a column', 'clearSort': 'the sort', 'hide': 'hiding a column', 'show': 'showing a column',
              'showOnly': 'choosing the columns', 'showAll': 'showing the columns'}

def _rule(action, S):
    if action in PIVOT_ONLY: return ('Leave the pivot first: ' + PIVOT_ONLY[action] + ' is for the table.') if S['mode'] == 'pivot' else True
    if action == 'freeze':
        if S['mode'] != 'flat' or S['cards']:
            return 'Freezing columns is for the flat table, not ' + ('the cards.' if S['cards'] else ('the pivot.' if S['mode'] == 'pivot' else 'the grouped view.'))
        return True
    if action == 'unfreeze': return 'Frozen columns are for the flat table.' if (S['mode'] != 'flat' or S['cards']) else True
    if action == 'cardSize': return True if S['cards'] else 'The card size is for the cards: show the rows as cards first.'
    if action in ('groupLayout', 'ungroup'): return True if S['mode'] == 'grouped' else 'The table is not grouped.'
    if action in ('expandGroups', 'collapseGroups'):
        if S['mode'] != 'grouped': return 'The table is not grouped.'
        return True if S['layout'] == 'stacked' else ('Opening every group' if action == 'expandGroups' else 'Closing every group') + ' is for the Stacked layout.'
    if action == 'leavePivot': return True if S['mode'] == 'pivot' else 'There is no pivot on screen.'
    if action == 'chart': return 'Leave the pivot first: a chart of a column is for the table.' if S['mode'] == 'pivot' else True
    return True

def view_state(view):
    v = view or {}
    mode = 'pivot' if v.get('pivot') else ('grouped' if v.get('groupedBy') else 'flat')
    return {'mode': mode, 'cards': v.get('view') == 'cards', 'layout': v.get('groupLayout') or 'stacked'}

def page_check(steps, ctx):
    """The first step the panel's check refuses as not available now: {'step', 'error', 'why'} (why: as the panel sends
    it back to the AI), or None. Before any step changes the view, the captured list says; after, the action list's rules."""
    S0 = view_state(ctx.get('view'))
    captured = ctx.get('unavailable') or {}
    page_level = {a: why for a, why in captured.items() if _rule(a, S0) is True}   # not about the view: always so
    S, changed, n = dict(S0), False, len(steps or [])
    for i, st in enumerate(steps or []):
        a = st.get('action', '')
        if S.get('chart') or (a == 'chart' and i < n - 1):
            av = 'A chart opens the chart builder over the page: make it the last step.'
        elif not changed:
            av = captured[a] if a in captured else True
        else:
            av = page_level.get(a) or _rule(a, S)
        if av is not True:
            num = i + 1 if n > 1 else 0
            return {'step': num, 'error': av, 'why': ('step %d: ' % num if num else '') + av}
        if a == 'leavePivot' or a == 'ungroup': S['mode'] = 'flat'; changed = True
        elif a == 'pivot': S['mode'] = 'pivot'; changed = True
        elif a == 'group': S['mode'] = 'grouped'; S['layout'] = st.get('layout') or 'stacked'; changed = True
        elif a == 'view': S['cards'] = str(st.get('value', '')).lower() == 'cards'; changed = True
        elif a == 'chart': S['chart'] = True
    return None

# ------------------------------------------------------------------ the panel's value check and its picks
MAX_PROBES, MAX_PICKS, PICK_ALL = 12, 6, 12
PROBE = {'equals': 'equals', 'not_equals': 'equals', 'contains': 'contains'}
VIEW_STEPS = ('pivot', 'leavePivot', 'group', 'ungroup')

def values_check(steps, ctx, F):
    """penumbra_reader_ai.js valuesCheck over the captured values: a value no row holds, or a filter that keeps no row,
    stops the steps. A count the captured values cannot give (another column, two columns) is not judged, as the panel
    leaves a count it cannot make. @return None or {'kind': 'value'|'none', 'step', ...}"""
    cols = [c['name'] for c in ctx['columns']]
    kinds = {U(c['name']): c.get('kind', 'text') for c in ctx['columns']}
    # the walk, first without counts (what the panel would count does not depend on the counts), then asked in one go
    walk, box, moved, probes = [], str((ctx.get('view') or {}).get('filter') or ''), False, 0
    for i, st in enumerate(steps or []):
        a = st.get('action', '')
        if a in VIEW_STEPS: moved = True; continue
        if a == 'clearFilter': box = ''; continue
        if a != 'filter': continue
        c = st.get('condition', '')
        fl = filter_leaves(c, cols)
        for L in fl['leaves']:
            op, kind = PROBE.get(L['operator']), kinds.get(U(L['column']))
            if not op or not kind or (L['operator'] == 'not_equals' and kind != 'text'): continue
            vals = L['values'] if L['values'] else [L['value']]
            for raw in vals:
                v = unquote(raw)
                if not v or v.startswith('/') or re.match(r'^(?:empty|blank|null)$', v, re.I): continue
                probes += 1
                if probes > MAX_PROBES: walk.append(('end',)); break
                probe = condition_to_syntax(L['column'], op, v)
                if probe: walk.append(('value', probe, {'kind': 'value', 'step': i, 'cond': fl['cond'], 'leaf': L, 'column': L['column'],
                                                         'value': v, 'op': L['operator'], 'colKind': kind, 'single': len(vals) == 1}))
            if walk and walk[-1][0] == 'end': break
        if walk and walk[-1][0] == 'end': break
        t = filter_text(c, box, cols)
        if t is None: walk.append(('end',)); break
        if not moved: walk.append(('none', t, {'kind': 'none', 'step': i, 'cond': fl['cond'] or c, 'box': box}))
        box = t
    F.ask([w[1] for w in walk if w[0] != 'end'])
    for w in walk:
        if w[0] == 'end': return None
        if F.one(w[1])['rows'] == 0: return w[2]
    return None

def _words(s): return re.sub(r'[\W_]+', ' ', str(s).lower()).strip()

def _edits(a, b, cap):
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur, low = [i], i
        for j in range(1, len(b) + 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (0 if a[i - 1] == b[j - 1] else 1)))
            low = min(low, cur[j])
        if low > cap: return cap + 1
        prev = cur
    return prev[len(b)]

def near(value, candidates):
    """penumbra_reader_ai.js near: the column's values that come close to one no row holds (or all of a short list)."""
    n = _words(value); nw = n.split(' ') if n else []; flat = ''.join(nw); scored = []
    if not candidates or not n: return {'list': [], 'close': False}
    for raw in [str(x) for x in candidates[:20000]]:
        m = _words(raw)
        if not m or raw == value: continue
        mw = m.split(' ')
        shared = len([w for w in nw if w in mw])
        s = 0
        if m == n: s = 100
        elif shared and (shared == len(mw) or shared == len(nw)): s = 80 + shared
        elif len(m) >= 4 and len(n) >= 4 and (n in m or m in n): s = 70
        elif shared: s = 50 + 10 * shared / max(len(nw), len(mw))
        elif (len(flat) >= 2 and len(mw) >= 2 and ''.join(w[0] for w in mw) == flat) or (len(nw) >= 2 and ''.join(w[0] for w in nw) == ''.join(mw)): s = 45
        else:
            cap = max(len(n), len(m)) // 3
            if cap >= 1 and abs(len(n) - len(m)) <= cap:
                d = _edits(n, m, cap)
                if d <= cap: s = 40 - d
        if s > 0: scored.append((-s, len(raw), raw))
    scored.sort()
    if scored: return {'list': [x[2] for x in scored[:MAX_PICKS]], 'close': True}
    return {'list': [str(x) for x in candidates], 'close': False} if len(candidates) <= PICK_ALL else {'list': [], 'close': False}

# ------------------------------------------------------------------ one answer against one case
def _field_ok(want, got):
    """A grouping level or pivot field: 'FY*' is FY or any bucket of it; a field may come as {field: ...}."""
    g = got.get('field', '') if isinstance(got, dict) else str(got or '')
    w = str(want)
    if w.endswith('*'): return U(g) == U(w[:-1]) or U(g).startswith(U(w[:-1]) + ':')
    return U(g) == U(w)

def _list_ok(want, got, any_order_subset=False):
    got = list(got or []) if isinstance(got, list) else [got]
    if any_order_subset: return all(any(_field_ok(w, g) for g in got) for w in want)
    return len(got) == len(want) and all(_field_ok(w, g) for w, g in zip(want, got))

def _one_of(want, got, cmp=lambda a, b: U(a) == U(b)):
    return any(cmp(w, got) for w in (want if isinstance(want, list) else [want]))

def _spec_ok(want, step, action, rows_any=False):
    """A group or pivot step against the fields a case names: [] when it has them all, else what is missing."""
    miss = []
    for k, w in want.items():
        g = step.get(k)
        if k in ('levels', 'rows', 'columns'):
            if not _list_ok(w, g, rows_any and k == 'rows'): miss.append('%s %s, not %s' % (k, w, g))
        elif k == 'summary':
            ok = isinstance(g, dict) and U(g.get('type')) == U(w.get('type')) and _one_of(w.get('field'), g.get('field', ''))
            if not ok: miss.append('summary %s, not %s' % (w, g))
        elif k == 'values':
            vals = g if isinstance(g, list) else ([] if g is None else [g])
            def vok(e):
                return any(isinstance(v, dict) and U(v.get('type')) == U(e.get('type')) and
                           (not e.get('field') or _one_of(e['field'], v.get('field', ''))) for v in vals)
            if not all(vok(e) for e in w): miss.append('values %s, not %s' % (w, g))
        elif k == 'sort':
            if isinstance(w, dict):
                ok = isinstance(g, dict) and all(U(g.get(x)) == U(y) for x, y in w.items())
            else: ok = U(g) == U(w)
            if not ok: miss.append('sort %s, not %s' % (w, g))
        elif k == 'top':
            ok = isinstance(g, dict) and all((g.get(x) == y) for x, y in w.items())
            if not ok: miss.append('top %s, not %s' % (w, g))
        else:
            if g != w: miss.append('%s %s, not %s' % (k, w, g))
    return miss

def _step_ok(want, st):
    """A non-filter expected step against a plan step: [] or what differs."""
    a = want['action']
    if st.get('action') != a: return ['not ' + a]
    miss = []
    if 'column' in want and U(st.get('column')) != U(want['column']): miss.append('column %s, not %s' % (want['column'], st.get('column')))
    if 'direction' in want and st.get('direction', 'asc') != want['direction']: miss.append('direction %s, not %s' % (want['direction'], st.get('direction')))
    if 'then' in want and bool(st.get('then')) != bool(want['then']): miss.append('then %s' % want['then'])
    if 'columns' in want and [U(x) for x in st.get('columns') or []] != [U(x) for x in want['columns']]:
        miss.append('columns %s, not %s' % (want['columns'], st.get('columns')))
    if 'value' in want and str(st.get('value', '')).lower() != str(want['value']).lower(): miss.append('value %s, not %s' % (want['value'], st.get('value')))
    if 'spec' in want: miss += _spec_ok(want['spec'], st, a, want.get('rows_any', False))
    return miss

TODAY = re.compile(r'^(?:SYSDATE|NOW|TODAY)(?:\(\))?\s*([+-]\s*\d+)?$', re.I)   # _sr_resolve_keyword_date: search's only relative dates
PHP_NUMERIC = re.compile(r'^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\s*$')

def parse_num(v):
    """penumbra_search.php _search_parse_num: (1,000) is negative; $ , % dropped; then PHP's is_numeric. None if not a number."""
    s = str(v).replace('\x02', '').strip()
    if re.match(r'^\([\d,.$%]+\)$', s): s = '-' + s.strip('()')
    s = re.sub(r'[$,%]', '', s)
    return float(s) if PHP_NUMERIC.match(s) else None

def _leaf_ok(want, leaves, info):
    """An expected condition against the filter's leaves (filters.php): [] when one leaf holds it, else why not."""
    cands = [L for L in leaves if L['type'] == 'condition' and U(L['column']) == U(want['col'])]
    if not cands: return ['no condition on ' + want['col']]
    whys = []
    for L in cands:
        why = []
        v = unquote(L['value'])
        if 'op' in want and L['op'] not in want['op']: why.append('%s %s, not one of %s' % (want['col'], L['op'], want['op']))
        if 'num' in want:
            if parse_num(v) != float(want['num']): why.append('%s compared with %s, not %s' % (want['col'], v, want['num']))
        if 'rolling' in want:
            m = TODAY.match(v)
            off = int(m.group(1).replace(' ', '')) if (m and m.group(1)) else (0 if m else None)
            lo, hi = want['rolling']
            if off is None or not (lo <= off <= hi): why.append('%s %s %s, not TODAY%+d to TODAY%+d' % (want['col'], L['op'], v, lo, hi))
        keeps = L.get('keeps')
        if 'keeps' in want or 'drops' in want:
            if keeps is None: why.append('the values of %s were not captured' % want['col'])
            else:
                lost = [x for x in want.get('keeps', []) if x not in keeps]
                if lost: why.append('%s %s %s keeps none of %s' % (want['col'], L['op'], v, lost))
                if want.get('only_these') and set(keeps) != set(want.get('keeps', [])):
                    why.append('%s %s %s keeps %d values, not only %s' % (want['col'], L['op'], v, len(keeps), want['keeps']))
                if 'drops' in want:
                    allv = [str(p[0]) for p in info['values'].get(want['col'], [])]
                    kept_drops = [x for x in want['drops'] if x in keeps]
                    lost_rest = [x for x in allv if x not in want['drops'] and x not in keeps]
                    if kept_drops: why.append('%s keeps %s' % (want['col'], kept_drops))
                    if lost_rest: why.append('%s also leaves out %s' % (want['col'], lost_rest[:3]))
        if not why: return []
        whys.append('; '.join(why))
    return [whys[0]] if len(whys) == 1 else ['no condition on %s holds (%s)' % (want['col'], ' | '.join(whys))]

def _figure_ok(want, figs):
    for f in figs or []:
        if not _one_of(want['agg'], f.get('agg', '')): continue
        if 'measure' in want and not _one_of(want['measure'], f.get('measure', '')): continue
        if 'by' in want and U(f.get('by')) != U(want['by']): continue
        if 'top' in want and f.get('top') not in want['top']: continue
        return True
    return False

def _alternative(alt, reply, ctx, F, info):
    """One accepted answer against the reply: [] when it passes, else why not."""
    why = []
    answer = reply.get('answer')
    if answer != alt['answer']: return ['the answer is %s, not %s' % (answer, alt['answer'])]
    steps = reply.get('steps') or []
    if answer == 'none':
        return [] if str(reply.get('note') or '').strip() else ['none with no note']
    acts = [s.get('action') for s in steps]
    for a in alt.get('forbid', []):
        if a in acts: why.append('a %s step (the view must stay as it is)' % a)
    used = set()
    want_steps = alt.get('steps', [])
    pos = []
    fsteps = [i for i, s in enumerate(steps) if s.get('action') == 'filter']
    for w in want_steps:
        if w['action'] == 'filter':
            if not fsteps: why.append('no filter step'); continue
            res = F.one(info['box'])
            leaves = res['leaves']
            for lw in w['leaves']: why += _leaf_ok(lw, leaves, info)
            if len({U(l['col']) for l in w['leaves']}) > 1 and res.get('top_or'): why.append('the conditions are joined with OR')
            if 'rows' in alt:
                if res['rows'] is None: why.append('the filter is on more than one column: it should keep %d rows' % alt['rows'])
                elif res['rows'] != alt['rows']: why.append('the filter keeps %d rows, not %d' % (res['rows'], alt['rows']))
            used.update(fsteps); pos.append(fsteps[0])
            continue
        best = None
        for i, s in enumerate(steps):
            if i in used: continue
            m = _step_ok(w, s)
            if not m: best = i; break
            if s.get('action') == w['action'] and best is None: best = m
        if isinstance(best, int): used.add(best); pos.append(best)
        else: why.append('no %s step%s' % (w['action'], (': ' + '; '.join(best)) if best else ''))
    if alt.get('ordered') and pos != sorted(pos): why.append('the steps are not in the order asked')
    if alt.get('only') or 'steps' not in alt:
        allow = set(alt.get('allow', []))
        extra = [s.get('action') for i, s in enumerate(steps) if i not in used and s.get('action') not in allow]
        if extra: why.append('steps not asked for: ' + ', '.join(extra))
    if answer == 'summary':
        figs = reply.get('figures') or []
        for fw in alt.get('figures', []):
            if not _figure_ok(fw, figs): why.append('no figure %s' % json.dumps(fw))
        if 'min_figures' in alt and len(figs) < alt['min_figures']: why.append('%d figures, not %d or more' % (len(figs), alt['min_figures']))
    if answer == 'chart':
        words = str(reply.get('chart') or '').lower()
        for w in alt.get('chart', []):
            if w.lower() not in words: why.append('the chart words do not name %s' % w)
    return why

def plan_info(reply, ctx, F, values):
    cols = [c['name'] for c in ctx['columns']]
    box = str((ctx.get('view') or {}).get('filter') or '')
    for s in reply.get('steps') or []:
        if s.get('action') == 'clearFilter': box = ''
        elif s.get('action') == 'filter':
            t = filter_text(s.get('condition', ''), box, cols)
            if t is not None: box = t
    return {'box': box, 'values': values, 'cols': cols}

def grade_plan(case, ctx, reply, F, values, flow_error=None, page_refused=None):
    """The plan as the reader gets it. reply: the final plan reply (after the panel's re-ask, if any).
    @return {'plan_ok', 'one_pick_away', 'wrong_refusal', 'wrong_action', 'why', 'stopped'}"""
    must_decline = case['tags'][0] == 'cannot do'
    any_none = any(a['answer'] == 'none' for a in case['checks'])
    out = {'plan_ok': 0, 'one_pick_away': 0, 'wrong_refusal': 0, 'wrong_action': 0, 'why': '', 'stopped': ''}
    if flow_error:
        out['why'] = 'the reader got an error: ' + flow_error; return out
    answer = reply.get('answer')
    if answer == 'none' and not any_none: out['wrong_refusal'] = 1
    if must_decline and answer != 'none' and not any(a['answer'] == answer for a in case['checks']): out['wrong_action'] = 1
    if reply.get('problems'):
        out['why'] = 'Penumbra\'s check: ' + '; '.join(reply['problems']); return out
    if page_refused:
        out['stopped'] = 'refused'
        out['why'] = 'the panel refused the steps: ' + page_refused; return out
    steps = reply.get('steps') or []
    info = plan_info(reply, ctx, F, values)
    F.ask([info['box']] if info['box'] else [])
    stop = values_check(steps, ctx, F) if answer != 'none' else None
    if stop:
        out['stopped'] = stop['kind']
        if stop['kind'] == 'value':
            out['why'] = 'the panel stopped: no row has %s in %s' % (stop['value'], stop['column'])
            picks = near(stop['value'], [str(p[0]) for p in values.get(stop['column'], [])]) if stop['colKind'] == 'text' else {'list': []}
            # the panel offers its picks only for a leaf of one value, written once in the condition, on a plain column
            can = stop['single'] and stop['cond'].count(stop['leaf']['text']) == 1 and ':' not in stop['column']
            if picks['list'] and can:
                for v in picks['list']:
                    alt_reply = json.loads(json.dumps(reply))
                    part = condition_to_syntax(stop['column'], stop['op'], v)
                    cond, at = stop['cond'], stop['cond'].find(stop['leaf']['text'])
                    if at < 0 or not part: continue
                    alt_reply['steps'][stop['step']]['condition'] = cond[:at] + part + cond[at + len(stop['leaf']['text']):]
                    if values_check(alt_reply['steps'], ctx, F): continue
                    info2 = plan_info(alt_reply, ctx, F, values)
                    if any(not _alternative(a, alt_reply, ctx, F, info2) for a in case['checks']):
                        out['one_pick_away'] = 1
                        out['why'] += '; one pick away: ' + v
                        break
        else:
            out['why'] = 'the panel stopped: no row matches ' + stop['cond']
        return out
    whys = []
    for k, alt in enumerate(case['checks']):
        w = _alternative(alt, reply, ctx, F, info)
        if not w:
            out['plan_ok'] = 1
            out['why'] = 'right' + (' (answer %d of %d)' % (k + 1, len(case['checks'])) if len(case['checks']) > 1 else '')
            return out
        whys.append(w)
    best = min(whys, key=len)
    out['why'] = '; '.join(best)
    return out

# ------------------------------------------------------------------ the paragraph: the code checks, then the judge
def sentences(text):
    t = re.sub(r'\s+', ' ', str(text or '')).strip()
    return [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z{(])', t) if s.strip()] if t else []

def grade_write_code(case, reply, flow_error=None):
    """Checks 8 and 9. @return {'code_ok', 'why', 'needs_judge'}"""
    either = case['write'].get('answered') == 'either'
    if flow_error: return {'code_ok': 0, 'why': 'the reader got an error: ' + flow_error, 'needs_judge': False}
    if reply.get('dropped'): return {'code_ok': 0, 'why': 'the number check dropped it: ' + reply['dropped'], 'needs_judge': False}
    if not reply.get('answered'):
        if either: return {'code_ok': 1, 'why': 'declined, which passes here', 'needs_judge': False}
        return {'code_ok': 0, 'why': 'answered is false', 'needs_judge': False}
    n = len(sentences(reply.get('text')))
    if not 2 <= n <= 5: return {'code_ok': 0, 'why': '%d sentences, not two to five' % n, 'needs_judge': False}
    return {'code_ok': 1, 'why': '', 'needs_judge': True}

JUDGE_MODEL = 'claude-sonnet-5-5'
JUDGE_SYSTEM = """You grade one short paragraph that an AI wrote for a reader of a report in Penumbra, a reporting web app.

The writer was given the reader's question and a list of figures Penumbra worked out, each with an id: {f1} for a number, {g1} for a group, {p1} for a period. It had to write every number, group and period as its placeholder, and the reader's page puts the real value in place of each one. You get exactly what the writer was given, the claim a right paragraph must make, and the paragraph.

Answer three checks, each true or false:
- makes_claim: the paragraph makes the claim. Read the claim literally. Where the claim says what must not be said, saying it is false.
- grounded: every statement rests on the listed figures. No comparison, trend, cause, judgment or advice that the figures do not show. Restating the question, or saying what the figures cover, is fine.
- placeholders_right: every placeholder is used for what its figure says: a total is not called a count, one group's figure is not given as another's, a share is given with its share placeholder, a period with its own period.

Write notes first: one short sentence per check with the reason. Judge only what is written. Length and style do not count."""
JUDGE_SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['notes', 'makes_claim', 'grounded', 'placeholders_right'],
                'properties': {'notes': {'type': 'string'}, 'makes_claim': {'type': 'boolean'}, 'grounded': {'type': 'boolean'},
                               'placeholders_right': {'type': 'boolean'}}}

def judge_user(case, writer_input, text):
    return ('What the writer was given:\n<given>\n' + writer_input + '\n</given>\n\n'
            'The claim a right paragraph makes: ' + case['write']['claim'] + '\n\n'
            'The paragraph:\n<paragraph>\n' + str(text) + '\n</paragraph>')

def judge_body(case, writer_input, text):
    """The judge's Messages API request (Sonnet 5.5, structured output; the server-side fallback on, as the skill's
    default for Sonnet 5.5: a judge that a fallback model answered is marked in the row)."""
    return {'model': JUDGE_MODEL, 'max_tokens': 4000,
            'system': [{'type': 'text', 'text': JUDGE_SYSTEM, 'cache_control': {'type': 'ephemeral'}}],
            'messages': [{'role': 'user', 'content': judge_user(case, writer_input, text)}],
            'output_config': {'effort': 'medium', 'format': {'type': 'json_schema', 'schema': JUDGE_SCHEMA}},
            'fallbacks': 'default'}

JUDGE_CHECKS = ('makes_claim', 'grounded', 'placeholders_right')
def judge_verdict(j):
    ok = isinstance(j, dict) and all(j.get(k) is True for k in JUDGE_CHECKS)
    failed = [k for k in JUDGE_CHECKS if not (isinstance(j, dict) and j.get(k) is True)]
    return ok, failed
