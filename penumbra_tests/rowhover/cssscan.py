# Reads a stylesheet well enough to say which rules make the browser work out half the page whenever something is added to it.
# What counts was measured in Edge on 2026-12-07, one rule at a time, as elements worked out for one <div> added to <body>
# (6,300 cells): the cases of the self-test below (the last four of NO are only about reading a selector). py -3 cssscan.py runs it.
import re

def blank_comments(src):
    """comments become spaces (line numbers stay), strings are left alone"""
    out, i = [], 0
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'|/\*.*?(?:\*/|$)', src, re.S):
        if m.group(0).startswith('/*'): out += [src[i:m.start()], re.sub(r'[^\n]', ' ', m.group(0))]; i = m.end()
    return ''.join(out) + src[i:]

def walk(s):
    """(index, character, depth of brackets before it, inside a string) of a selector"""
    depth, q, i = 0, None, 0
    while i < len(s):
        c = s[i]
        yield i, c, depth, q
        if c == '\\': i += 2; continue
        if q: q = None if c == q else q
        elif c in '"\'': q = c
        elif c in '([': depth += 1
        elif c in ')]': depth -= 1
        i += 1

def split_top(s, sep=','):
    out, last = [], 0
    for i, c, depth, q in walk(s):
        if c == sep and not depth and not q: out.append(s[last:i]); last = i + 1
    return out + [s[last:]]

def rules(src):
    """(line, selector list) of every style rule, inside @media and the like too"""
    s, out, start, stack, line, upto = blank_comments(src), [], 0, [], 1, 0
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'|\((?:[^()"\']|"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\')*\)|[{};]', s):
        c = m.group(0)
        if c not in '{};': continue
        if c == '{':
            head = s[start:m.start()]; h = head.strip()
            if h and h[0] != '@' and 'keyframes' not in stack[-1:]:
                at = start + len(head) - len(head.lstrip()); line += s.count('\n', upto, at); upto = at; out.append((line, h))
            stack.append('keyframes' if re.match(r'@(-\w+-)?keyframes', h) else '')
        elif c == '}' and stack: stack.pop()
        start = m.end()
    return out

def parts(sel):
    """[(part, what joins it to the next one: a space, >, + or ~; '' for the last)]"""
    s, out, cur = re.sub(r'\s+', ' ', sel.strip()), [], ''
    for i, c, depth, q in walk(s):
        if c in ' >+~' and not depth and not q:
            if cur: out.append((cur, ' ')); cur = ''
            if c != ' ' and out: out[-1] = (out[-1][0], c)
        else: cur += c + (s[i + 1:i + 2] if c == '\\' else '')
    return out + [(cur, '')] if cur else out
def last_part(sel): return (parts(sel) or [('', '')])[-1][0]

def tag(part): return re.match(r'[\w-]*', part).group(0).lower()
def has(part): return any(part.startswith(':has(', i) for i, c, depth, q in walk(part) if not q)
def lists(part, kinds):
    """the selectors in a part's own :is(...) and the like"""
    for i, c, depth, q in walk(part):
        m = not depth and not q and re.compile(r':(?:%s)\(' % kinds).match(part, i)
        if not m: continue
        inner = next((part[m.end():j] for j, ch, d, qq in walk(part) if j >= m.end() and ch == ')' and d == 1 and not qq), part[m.end():])
        yield from split_top(inner)

# tags of which a page has a handful, however big the report
FEW = {'html', 'body', 'table', 'thead', 'tbody', 'tfoot', 'caption', 'main', 'nav', 'header', 'footer', 'form', 'button', 'input', 'select', 'textarea', 'label', 'option'}
def narrow(part):
    """few elements can match it: it names a class, an id or an attribute itself. Behind a tag a list is no help: td:where(.a, .b)
    counts as every td"""
    if re.search(r'[#.\[]', ''.join(c for i, c, depth, q in walk(part) if not depth and not q)): return True
    if tag(part): return tag(part) in FEW
    inner = list(lists(part, 'is|where'))
    return bool(inner) and all(narrow(last_part(a)) for a in inner)

def pays(sel):
    """a :has() asked of something AROUND the last part (joined by a space or >), and a last part that many elements match"""
    ps = parts(sel)
    if not ps: return False
    last = ps[-1][0]
    return (any(has(p) and j in ' >' for p, j in ps[:-1]) and not narrow(last)) or any(pays(a) for a in lists(last, 'is|where|not'))

def scan(src):
    """[(line, selector)] of those"""
    return [(ln, s.strip()) for ln, head in rules(src) if ':has(' in head for s in split_top(head) if ':has(' in s and pays(s)]

YES = ['body:has(#a) td', 'tr:has(#a) td', 'tr:has(> .z) > td', '.z:has(p) td', 'body:has(#a) .z td', 'body:has(#a) tr', 'body:has(#a) a', '#a:has(p) > *', 'body:has(#a) :hover', 'body:has(#a) td:hover', 'body:has(#a) tr:hover td',
       'body:has(#a) td::before', 'body:has(#a) td:nth-child(2)', 'body:has(#a) td:not(.z)', 'body:has(#a) td:not([rowspan])', 'body:has(#a) td:where(.z, .y)', 'body:has(#a) td:is(.z)', 'body:has(#a) td:is(.z, :not(.y))',
       ':is(body:has(#a)) td', 'body:has(#a) tr + tr td', 'td:where(body:has(#a) td)', 'td.z:where(body:has(#a) td)', 'td:not(body:has(#a) td)', 'td:is(tr:has(.z) > td)',
       'tr:hover:where(:not(:has(> td[rowspan]:not([rowspan="1"]):hover))) td:where(:not([rowspan]), [rowspan="1"]):not(.h):not([style*="background"])']
NO = ['td:has(#a)', 'tr:has(#a)', 'td:where(:has(#a))', 'tr:has(#a) + tr', 'tr:has(#a) ~ tr', 'tr:has(#a) + tr td', 'td:where(tr:has(#a) + tr td)', 'body:has(#a) td.z', 'body:has(#a) td[z]', 'body:has(#a) td.z:where(.y)',
      'body:has(#a) :is(.z, .y)', 'body:has(#a) :where(.z, .y)', 'td:not(body:has(#a) td.z)', 'html:has(#a) td:hover .z', 'a:has(b) body', 'a:has(b) td[data-x=":has( td"]', 'a[title=":has(x)"] td', 'tr:hover td']
def selftest():
    """what it gets wrong, '' = nothing"""
    r = rules('/* a{b} */ .x, .y:not(.z, .w) { color: red; background: url("a;b{c}") }\n@media print {\n  td { x: y }\n}\n@keyframes k { from { a: b } to { c: d } }\n.q{content:"}"}\n.last { a: url(data:x;y) }')
    bad = [s for s in YES if not pays(s)] + [s for s in NO if pays(s)]
    return ', '.join(bad) + ('' if r == [(1, '.x, .y:not(.z, .w)'), (3, 'td'), (6, '.q'), (7, '.last')] else ' rules: %s' % r)

if __name__ == '__main__': print('selftest', selftest() or 'ok')
