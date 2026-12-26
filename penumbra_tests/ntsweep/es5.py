# Turns a lifted main.js function into ES5 for cscript's old engine: const/let, arrows, template strings, for..of.
import json, re, subprocess, sys, os, tempfile
LIFT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '_lib', 'pnblift.py')
R = ''   # the build: t_dashjs.py sets it
W = os.path.dirname(os.path.abspath(__file__))

def lift(rel, names, **opt):
    out = os.path.join(W, '_lift.json')
    cmd = [sys.executable, '-I', LIFT, R + '/' + rel] + list(names) + ['--json', '--out', out]
    for k, v in opt.items(): cmd += ['--' + k, str(v)]
    p = subprocess.run(cmd, capture_output=True, text=True)
    if not os.path.isfile(out): raise SystemExit('lift failed: ' + p.stdout + p.stderr)
    j = json.load(open(out, encoding='utf-8')); os.unlink(out)
    r = {}
    for n in names:
        if 'error' in j[n]: raise SystemExit('lift ' + n + ': ' + str(j[n]['error']))
        r[n] = j[n]['text']
    return r

# split into code / non-code pieces (strings, regexes, comments, templates)
def pieces(s):
    out, i, buf, n = [], 0, '', len(s)
    prev = ''   # last significant char or word
    def flush():
        nonlocal buf
        if buf: out.append(('c', buf)); buf = ''
    while i < n:
        c = s[i]
        if s.startswith('//', i):
            j = s.find('\n', i); j = n if j < 0 else j
            i = j; continue
        if s.startswith('/*', i):
            j = s.find('*/', i) + 2; i = j; buf += ' '; continue
        if c in '"\'':
            j = i + 1
            while s[j] != c:
                j += 2 if s[j] == '\\' else 1
            flush(); out.append(('s', s[i:j + 1])); i = j + 1; prev = 'x'; continue
        if c == '`':
            j = i + 1; parts = []; cur = ''
            while s[j] != '`':
                if s[j] == '\\': cur += s[j:j + 2]; j += 2; continue
                if s.startswith('${', j):
                    d, k = 1, j + 2
                    while d:
                        if s[k] == '{': d += 1
                        elif s[k] == '}': d -= 1
                        k += 1
                    parts.append(('t', cur)); parts.append(('e', s[j + 2:k - 1])); cur = ''; j = k; continue
                cur += s[j]; j += 1
            parts.append(('t', cur))
            js = "(''"
            for k, v in parts:
                if k == 't':
                    if v: js += " + '" + v.replace("'", "\\'").replace('\r', '').replace('\n', '\\n') + "'"
                else: js += ' + (' + es5(v) + ')'
            flush(); out.append(('s', js + ')')); i = j + 1; prev = 'x'; continue
        if c == '/' and (prev == '' or prev in '(,=:[!&|?{};+-*%<>~^\n' or re.search(r'\b(return|typeof|case|in|of)$', (buf or '').rstrip()[-8:])):
            j, cls = i + 1, False
            while True:
                if s[j] == '\\': j += 2; continue
                if s[j] == '[': cls = True
                elif s[j] == ']': cls = False
                elif s[j] == '/' and not cls: break
                j += 1
            j += 1
            while j < n and s[j].isalpha(): j += 1
            rx = s[i:j]
            m = re.match(r'(?s)/(.*)/([a-z]*)$', rx)
            fl = m.group(2)
            flush(); out.append(('s', '/' + m.group(1) + '/' + fl.replace('u', '').replace('y', '').replace('s', ''))); i = j; prev = 'x'; continue
        buf += c
        if not c.isspace(): prev = c
        i += 1
    flush()
    return out

def es5(s):
    ps = pieces(s)
    # placeholders keep the rewriting off strings and regexes
    store, code = [], ''
    for k, v in ps:
        if k == 'c': code += v
        else: store.append(v); code += '\u0001%d\u0002' % (len(store) - 1)
    code = re.sub(r'\b(?:const|let)\b(?=\s+[\w$\[{])', 'var', code)
    cnt = [0]
    def forof(m):
        cnt[0] += 1
        return 'for (var __i%d = 0, __a%d = %s; __i%d < __a%d.length; __i%d++) { var %s = __a%d[__i%d];' % (cnt[0], cnt[0], m.group(2), cnt[0], cnt[0], cnt[0], m.group(1), cnt[0], cnt[0])
    code = re.sub(r'for\s*\(\s*var\s+(\w+)\s+of\s+([^)]*(?:\([^)]*\))?[^)]*)\)\s*\{', forof, code)
    # arrows, innermost last: rewrite the LAST one each time
    while True:
        a = code.rfind('=>')
        if a < 0: break
        b = a - 1
        while code[b].isspace(): b -= 1
        if code[b] == ')':
            d, p = 1, b - 1
            while d:
                if code[p] == ')': d += 1
                elif code[p] == '(': d -= 1
                p -= 1
            st = p + 1; params = code[st + 1:b]
        else:
            p = b
            while p >= 0 and (code[p].isalnum() or code[p] in '_$'): p -= 1
            st = p + 1; params = code[st:b + 1]
        q = a + 2
        while code[q].isspace(): q += 1
        if code[q] == '{':
            code = code[:st] + 'function (' + params + ') ' + code[q:]
        else:
            d, e = 0, q
            while e < len(code):
                ch = code[e]
                if ch in '([{': d += 1
                elif ch in ')]}':
                    if d == 0: break
                    d -= 1
                elif ch in ',;' and d == 0: break
                e += 1
            code = code[:st] + 'function (' + params + ') { return ' + code[q:e] + '; }' + code[e:]
    return re.sub('\u0001(\\d+)\u0002', lambda m: store[int(m.group(1))], code)

def run(js, name):
    p = os.path.join(W, name)
    open(p, 'w', encoding='utf-16').write(open(os.path.join(W, 'polyfill.js'), encoding='utf-8').read() + '\n' + js)
    r = subprocess.run(['cscript', '//nologo', '//E:{16d51579-a30b-4c8b-a276-0ff4dc41e755}', p], capture_output=True, timeout=60)
    o = r.stdout.decode('cp437', 'replace') + r.stderr.decode('cp437', 'replace')
    return o.replace('\r\n', '\n').replace(W.replace('/', '\\'), '')
