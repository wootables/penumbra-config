#!/usr/bin/env python3
"""pnblift: lift one definition out of an app file by NAME, whatever its indentation or line endings.

Shared by the penumbra_tests suites (2026-11-29). A suite that copies a function out of the app should
ask for it by name here instead of matching its exact first and last lines: those break whenever the
app re-indents a function, wraps it in a guard, changes line endings or rewrites its last line, though
the function still does the same thing (escapeHtml e42ff7e, penumbraAuthListIsPublic 9ccdc94).

What it finds (any indentation, CRLF or LF, the original bytes are returned unchanged):
  JS   function NAME(...) {...}          async function / function*
       NAME = function (...) {...};      also NAME: function, obj.NAME = ..., var/let/const NAME = ...
       NAME = (...) => {...};            arrow functions, block or expression body
       NAME(...) {...}                   method shorthand in an object or class
       kind='var': var/let/const NAME = <value>;   (object, array, string, anything up to its ';')
  PHP  function NAME(...) {...}          at any indent (inside if (!function_exists(...)) too), with
                                         a return type; modifiers (public static ...) are left out
       kind='var': $NAME = <value>;  or  const NAME = <value>;
  PHP pages: JS inside the page's inline HTML (<script>) or a heredoc is lexed as JS. lang 'php' tries PHP
       code first, then that embedded JS; 'php-js' asks for embedded JS only. JS built up in PHP quoted
       strings ("..." . "...") is not liftable.
The end is the matching closing brace, found by a scanner that skips strings, comments, template
literals (with ${...}), regex literals (JS) and heredocs (PHP).

More than one definition of NAME is an error unless you say which: nth=K (1-based, in file order),
after='text' (the first definition after this text, which must occur once) or within='OUTER' (lift
OUTER first, then look inside it).

Python:     import pnblift; code = pnblift.lift_file(path, 'escapeHtml')
            r = pnblift.find(text, 'escapeHtml', lang='js')   -> dict text/start/end/line/kind
            new_text = pnblift.replace_once(text, old, new)    # a mutant, LF or CRLF anchor alike
CLI:        py -3 -I pnblift.py FILE NAME [NAME ...] [--lang js|php|php-js] [--nth K] [--after T] [--within F]
                [--kind fn|var] [--eol keep|lf|crlf] [--max N] [--json] [--out FILE]
            One NAME without --json prints the code; --json prints {name: {text,start,end,line,kind}}
            or {name: {error}}. Exit 2 if any name failed.
PowerShell: pnblift.ps1 (Get-PnbLift, Invoke-PnbReplaceOnce).  PHP: pnblift.php (pnb_lift, pnb_define,
            pnb_replace_once).  See README.md beside this file.
"""
import difflib, json, os, re, sys

__all__ = ['LiftError', 'find', 'lift', 'lift_file', 'read', 'replace_once', 'count_eol', 'lang_of']


class LiftError(Exception):
    pass


def read(path):
    with open(path, 'rb') as f:
        return f.read().decode('utf-8', 'surrogateescape')


def lang_of(path):
    return 'php' if os.path.splitext(path)[1].lower() in ('.php', '.inc') else 'js'


def _line(s, i):
    return s.count('\n', 0, i) + 1


# ---------------------------------------------------------------- scanner ---------------------------------------
_OPEN = {'{': '}', '(': ')', '[': ']'}
_JS_INT = re.compile(r'[\'"`/{}()\[\];,\n]')
_PHP_INT = re.compile(r'[\'"`/{}()\[\];,\n#<?]')
_PHP_OPEN_TAG = re.compile(r'<\?(?:php\b|=)?', re.I)
_JS_REGEX_KW = frozenset('return typeof instanceof in of new delete void throw case do else yield await'.split())
_PHP_HEREDOC = re.compile(r'<<<[ \t]*(["\']?)([A-Za-z_]\w*)\1\r?\n')


def _skip_quote(s, i, q):
    """s[i] is a quote; return the index after its closing quote."""
    n = len(s)
    j = i + 1
    while j < n:
        c = s[j]
        if c == '\\':
            j += 2
            continue
        if c == q:
            return j + 1
        j += 1
    raise LiftError('unclosed %s string from line %d' % (q, _line(s, i)))


def _regex_allowed(s, i, cend=None):
    j = i - 1
    while j >= 0:
        if cend and (j + 1) in cend:   # the end of a comment (before its CR/LF): look before it
            j = cend[j + 1] - 1
        elif s[j] in ' \t\r\n':
            j -= 1
        else:
            break
    if j < 0:
        return True
    c = s[j]
    if c in '(,=:[!&|?{};+-*%<>~^}':
        return True
    if c.isalnum() or c in '_$':
        k = j
        while k >= 0 and (s[k].isalnum() or s[k] in '_$'):
            k -= 1
        return s[k + 1:j + 1] in _JS_REGEX_KW
    return False


def _skip_regex(s, i):
    """s[i] is '/' that starts a regex literal; return the index after its flags, or None if it is not one."""
    n = len(s)
    j = i + 1
    incls = False
    while j < n:
        c = s[j]
        if c == '\\':
            j += 2
            continue
        if c in '\r\n':
            return None
        if incls:
            if c == ']':
                incls = False
        elif c == '[':
            incls = True
        elif c == '/':
            j += 1
            while j < n and (s[j].isalnum() or s[j] == '_'):
                j += 1
            return j
        j += 1
    return None


def _skip_template(s, i):
    """s[i] is a backtick; return the index after the closing one (nested ${...} scanned as code)."""
    n = len(s)
    j = i + 1
    while j < n:
        c = s[j]
        if c == '\\':
            j += 2
            continue
        if c == '`':
            return j + 1
        if c == '$' and j + 1 < n and s[j + 1] == '{':
            j = _scan(s, j + 1, 'js', 'close')
            continue
        j += 1
    raise LiftError('unclosed template literal from line %d' % _line(s, i))


def _scan(s, i, lang, mode):
    """Scan code from i.
    mode 'close': s[i] is an opener; return the index after its matching closer.
    mode 'stmt' : return the index after the first ';' at depth 0.
    mode 'expr' : return the index of the first ',' ';' newline or unmatched closer at depth 0.
    """
    n = len(s)
    stack = []
    if mode == 'close':
        if s[i] not in _OPEN:
            raise LiftError('expected an opening bracket at line %d' % _line(s, i))
        stack.append(_OPEN[s[i]])
        i += 1
    rx = _JS_INT if lang == 'js' else _PHP_INT
    cend = {}   # comment end -> start, so the regex test can look past comments
    while True:
        m = rx.search(s, i)
        if not m:
            break
        i = m.start()
        c = s[i]
        if c in '"\'':
            i = _skip_quote(s, i, c)
            continue
        if c == '`':
            i = _skip_template(s, i) if lang == 'js' else _skip_quote(s, i, '`')
            continue
        if c == '/':
            d = s[i + 1:i + 2]
            if d == '/':
                e = _eol_comment_end(s, i, lang)
                cend[e] = i
                i = e
                continue
            if d == '*':
                e = s.find('*/', i + 2)
                if e < 0:
                    raise LiftError('unclosed /* comment from line %d' % _line(s, i))
                cend[e + 2] = i
                i = e + 2
                continue
            if lang == 'js' and _regex_allowed(s, i, cend):
                e = _skip_regex(s, i)
                if e:
                    i = e
                    continue
            i += 1
            continue
        if c == '#':   # PHP only (not in the JS pattern); '#[' is an attribute
            if s[i + 1:i + 2] == '[':
                i += 1
            else:
                i = _eol_comment_end(s, i, lang)
            continue
        if c == '?':   # PHP only: '?>' leaves PHP; inline HTML runs to the next open tag
            if s[i + 1:i + 2] == '>':
                t = _PHP_OPEN_TAG.search(s, i + 2)
                i = t.end() if t else n
            else:
                i += 1
            continue
        if c == '<':   # PHP only
            h = _PHP_HEREDOC.match(s, i)
            if h:
                end = re.compile(r'(?m)^[ \t]*' + re.escape(h.group(2)) + r'(?![A-Za-z0-9_])').search(s, h.end())
                if not end:
                    raise LiftError('unclosed heredoc %s from line %d' % (h.group(2), _line(s, i)))
                i = end.end()
            else:
                i += 1
            continue
        if c in _OPEN:
            stack.append(_OPEN[c])
            i += 1
            continue
        if c in '})]':
            if not stack:
                if mode == 'expr':
                    return i
                raise LiftError('unmatched %r at line %d' % (c, _line(s, i)))
            if stack[-1] != c:
                raise LiftError('%r at line %d does not close %r' % (c, _line(s, i), stack[-1]))
            stack.pop()
            i += 1
            if mode == 'close' and not stack:
                return i
            continue
        if not stack:
            if mode == 'stmt' and c == ';':
                return i + 1
            if mode == 'expr' and c in ';,\n':
                return i
        i += 1
    if mode == 'expr':
        return n
    raise LiftError('reached the end of the file without the closing bracket')


def _eol_comment_end(s, i, lang):
    e = s.find('\n', i)
    if e < 0:
        e = len(s)
    if lang == 'php':
        q = s.find('?>', i, e)
        if q >= 0:
            return q
    return e


def _skip_ws(s, i):
    n = len(s)
    while i < n:
        if s[i] in ' \t\r\n':
            i += 1
        elif s.startswith('//', i):
            e = s.find('\n', i)
            i = len(s) if e < 0 else e
        elif s.startswith('/*', i):
            e = s.find('*/', i + 2)
            if e < 0:
                return n
            i = e + 2
        else:
            break
    return i


# ---------------------------------------------------------------- definitions -----------------------------------
_ID = r'[A-Za-z_$][\w$]*'
_JS_PREFIX = re.compile(r'^\s*(?:(?:export|default|static|async|get|set)\s+|(?:var|let|const)\s+|' + _ID + r'(?:\.' + _ID + r')*\.)*$')
_JS_NOT_METHOD = frozenset('if for while switch catch function return typeof with do else new'.split())


def _in_comment_or_string(s, i):
    ls = s.rfind('\n', 0, i) + 1
    pre = s[ls:i]
    st = pre.lstrip()
    if st.startswith('*') or st.startswith('/*') or st.startswith('#') and not st.startswith('#['):
        return True
    code = _strip_strings(pre)
    if code is None or '//' in code:
        return True
    return '/*' in code and '*/' not in code[code.rfind('/*'):]


def _strip_strings(pre):
    """The line prefix with closed strings removed, or None if it ends inside a string."""
    out = []
    i, n = 0, len(pre)
    while i < n:
        c = pre[i]
        if c in '"\'`':
            j = i + 1
            while j < n and pre[j] != c:
                j += 2 if pre[j] == '\\' else 1
            if j >= n:
                return None
            i = j + 1
            continue
        out.append(c)
        i += 1
    return ''.join(out)


def _js_candidates(s, name, kind, where=None):
    nm = re.escape(name)
    found = []
    for m in re.finditer(r'(?<![\w$])' + nm + r'(?![\w$])', s):
        a, b = m.start(), m.end()
        if where is not None and not where(a):
            continue
        if _in_comment_or_string(s, a):
            continue
        ls = s.rfind('\n', 0, a) + 1
        pre = s[ls:a]
        if kind == 'var':
            mm = re.search(r'\b(?:var|let|const)\s+$', pre)
            eq = re.match(r'\s*=(?!=)\s*', s[b:])
            if mm and eq:
                start = ls + len(pre) - len(pre.lstrip())
                v = b + eq.end()
                end = _scan(s, v, 'js', 'close') if s[v] in _OPEN else _scan(s, v, 'js', 'expr')
                end = _take_semicolon(s, end)
                found.append((start, end, 'var'))
            continue
        # function NAME( / function* NAME( / async function NAME(
        fm = re.search(r'(?:\basync\s+)?\bfunction\s*\*?\s*$', pre)
        if fm:
            start = ls + fm.start()
            end = _fn_body_end(s, b, 'js')
            if end:
                found.append((start, end, 'function'))
            continue
        if pre.rstrip().endswith('.') and not _JS_PREFIX.match(pre):
            continue
        # NAME = function / NAME: function / NAME = (...) => / NAME = x =>
        am = re.match(r'\s*(=(?![=>])|:)\s*', s[b:])
        if am and (_JS_PREFIX.match(pre) or pre.rstrip()[-1:] in ('{', ',', '')):
            v = b + am.end()
            fx = re.match(r'(?:async\s+)?function\b\s*\*?\s*(?:' + _ID + r')?\s*', s[v:])
            if fx:
                end = _fn_body_end(s, v + fx.end(), 'js')
            else:
                end = _arrow_end(s, v)
            if end:
                # 'NAME: function' starts at NAME (other properties may share its line);
                # 'var NAME = ...' / 'window.NAME = ...' starts at the line's first word
                if am.group(1) == '=' and _JS_PREFIX.match(pre):
                    start = ls + len(pre) - len(pre.lstrip())
                else:
                    start = a
                if am.group(1) == '=':
                    end = _take_semicolon(s, end)
                found.append((start, end, 'expression' if fx else 'arrow'))
            continue
        # method shorthand: NAME(...) {   (line starts with it, or after async/static/get/set)
        if s[b:b + 1] == '(' or re.match(r'\s*\(', s[b:]):
            if name in _JS_NOT_METHOD or not re.match(r'^\s*(?:(?:static|async|get|set)\s+)*$', pre):
                continue
            end = _fn_body_end(s, b, 'js')
            if end:
                start = ls + len(pre) - len(pre.lstrip())
                found.append((start, end, 'method'))
    return found


def _arrow_end(s, v):
    """v is where an arrow function's parameters start; return its end, or None if it is not one."""
    am = re.match(r'(?:async\s+)?', s[v:])
    p = v + am.end()
    if s[p:p + 1] == '(':
        q = _scan(s, p, 'js', 'close')
    else:
        im = re.match(_ID, s[p:])
        if not im:
            return None
        q = p + im.end()
    ar = re.match(r'\s*=>\s*', s[q:])
    if not ar:
        return None
    body = q + ar.end()
    if s[body:body + 1] == '{':
        return _scan(s, body, 'js', 'close')
    return _scan(s, body, 'js', 'expr')


def _fn_body_end(s, b, lang):
    """b is just after the function's name (or the keyword); return the end of its body, or None."""
    p = _skip_ws(s, b)
    if s[p:p + 1] != '(':
        return None
    q = _scan(s, p, lang, 'close')
    q = _skip_ws(s, q)
    if lang == 'php':
        um = re.match(r'use\s*', s[q:])
        if um and s[q + um.end():q + um.end() + 1] == '(':
            q = _skip_ws(s, _scan(s, q + um.end(), lang, 'close'))
        tm = re.match(r':\s*\??\s*[\w\\|&?() ]+?(?=\s*\{)', s[q:])
        if tm:
            q = _skip_ws(s, q + tm.end())
    if s[q:q + 1] != '{':
        return None   # a declaration only (interface / abstract), or a call
    return _scan(s, q, lang, 'close')


def _take_semicolon(s, end):
    m = re.match(r'[ \t]*;', s[end:])
    return end + m.end() if m else end


_REG_CACHE = {}


def _php_regions(s):
    """Sorted (start, end, type) of the parts of a PHP file that are not PHP code:
    'html' (outside <?php ... ?>), 'heredoc' (a heredoc/nowdoc body), 'string' (a quoted string)."""
    key = (id(s), len(s), s[:64])
    if key in _REG_CACHE:
        return _REG_CACHE[key]
    regs = []
    n = len(s)
    t = _PHP_OPEN_TAG.search(s, 0)
    if not t:
        regs.append((0, n, 'html'))
        i = n
    else:
        if t.start() > 0:
            regs.append((0, t.start(), 'html'))
        i = t.end()
    rx = re.compile(r'[\'"`/#<?]')
    while i < n:
        m = rx.search(s, i)
        if not m:
            break
        i = m.start()
        c = s[i]
        if c in '"\'`':
            e = _skip_quote(s, i, c)
            regs.append((i, e, 'string'))
            i = e
        elif c == '/' and s[i + 1:i + 2] == '/' or c == '#' and s[i + 1:i + 2] != '[':
            i = _eol_comment_end(s, i, 'php')
        elif c == '/' and s[i + 1:i + 2] == '*':
            e = s.find('*/', i + 2)
            i = n if e < 0 else e + 2
        elif c == '?' and s[i + 1:i + 2] == '>':
            t = _PHP_OPEN_TAG.search(s, i + 2)
            e = t.start() if t else n
            regs.append((i + 2, e, 'html'))
            i = t.end() if t else n
        elif c == '<':
            h = _PHP_HEREDOC.match(s, i)
            if h:
                end = re.compile(r'(?m)^[ \t]*' + re.escape(h.group(2)) + r'(?![A-Za-z0-9_])').search(s, h.end())
                e = end.start() if end else n
                regs.append((h.end(), e, 'heredoc'))
                i = end.end() if end else n
            else:
                i += 1
        else:
            i += 1
    _REG_CACHE.clear()
    _REG_CACHE[key] = regs
    return regs


def _region_at(regs, pos):
    import bisect
    k = bisect.bisect_right(regs, (pos, float('inf'), '')) - 1
    if k >= 0 and regs[k][0] <= pos < regs[k][1]:
        return regs[k]
    return None


def _php_embedded_js(s, name, kind):
    """JS definitions inside a PHP file's inline HTML or heredocs (a page's <script>)."""
    regs = _php_regions(s)

    def inside(pos):
        r = _region_at(regs, pos)
        return bool(r) and r[2] in ('html', 'heredoc')
    def chain_end(r):
        """A script in inline HTML may hold short <?php echo ... ?> blocks: run on through them."""
        k = regs.index(r)
        end = r[1]
        while r[2] == 'html' and k + 1 < len(regs):
            k += 1
            nx = regs[k]
            if nx[2] == 'string' and nx[1] - end < 400:
                continue        # a string inside the echo block
            if nx[2] != 'html' or nx[0] - end > 400:
                break
            end = nx[1]
        return end

    out = []
    # A heredoc whose body opens with <?php holds PHP source (generate_stub.php writes the stub that way):
    # its functions are lexed as PHP, never as JS.
    def php_doc(r):
        return r[2] == 'heredoc' and s[r[0]:r[0] + 40].lstrip().lower().startswith('<?php')
    if kind == 'fn':
        for m in re.finditer(r'(?<![\w$])function\s+&?\s*' + re.escape(name) + r'(?![\w$])', s):
            r = _region_at(regs, m.start())
            if not r or not php_doc(r) or _in_comment_or_string(s, m.start()):
                continue
            end = _fn_body_end(s, m.end(), 'php')
            if end and end <= r[1]:
                out.append((m.start(), end, 'heredoc-php-function'))
    for c in _js_candidates(s, name, kind, where=lambda p: inside(p) and not php_doc(_region_at(regs, p))):
        r = _region_at(regs, c[0])
        if c[1] > chain_end(r):
            raise LiftError('%s at line %d runs past the end of its %s block' % (name, _line(s, c[0]), r[2]))
        out.append((c[0], c[1], 'js-' + c[2]))
    return out


def _php_candidates(s, name, kind):
    regs = _php_regions(s)
    return _php_code_candidates(s, name, kind, where=lambda pos: _region_at(regs, pos) is None)


def _php_code_candidates(s, name, kind, where=None):
    nm = re.escape(name)
    found = []
    if kind == 'var':
        rx = r'(?:(?<![\w$])\$' + nm + r'|\bconst\s+' + nm + r')(?![\w])\s*=(?![=>])'
    else:
        rx = r'(?<![\w$])function\s+&?\s*' + nm + r'(?![\w])'
    for m in re.finditer(rx, s, re.I if kind != 'var' else 0):
        a = m.start()
        if where is not None and not where(a):
            continue
        if _in_comment_or_string(s, a):
            continue
        if kind == 'var':
            end = _scan(s, m.end(), 'php', 'stmt')
            found.append((a, end, 'var'))
        else:
            end = _fn_body_end(s, m.end(), 'php')
            if end:
                found.append((a, end, 'function'))
    return found


# ---------------------------------------------------------------- public API ------------------------------------
def find(text, name, lang='js', kind='fn', nth=None, after=None, within=None, max_len=None):
    """Return {'text','start','end','line','kind'} for one definition of NAME in TEXT.
    lang: 'js'; 'php' (PHP code, else JS embedded in the page's HTML/heredocs); 'php-js' (embedded JS only)."""
    s = text
    lo, hi = 0, len(s)
    if within:
        outer = find(text, within, lang=lang, after=after)
        lo, hi, after = outer['start'] + 1, outer['end'], None
    if after is not None:
        k = count_eol(s, after)
        if k['count'] != 1:
            raise LiftError('after-anchor found %d times (it must be found once): %r' % (k['count'], after[:80]))
        lo = max(lo, k['index'] + len(k['form']))
    if lang == 'php':
        cands = [c for c in _php_candidates(s, name, kind) if lo <= c[0] < hi]
        if not cands and kind == 'fn':
            cands = _php_embedded_js(s, name, kind)
    elif lang == 'php-js':
        cands = _php_embedded_js(s, name, kind)
    else:
        cands = _js_candidates(s, name, kind)
    cands = sorted(set(c for c in cands if lo <= c[0] < hi and c[1] <= hi))
    if not cands:
        if lang in ('php', 'php-js'):
            regs = _php_regions(s)
            for m in re.finditer(r'(?<![\w$])function\s*\*?\s*' + re.escape(name) + r'\s*\(', s):
                r = _region_at(regs, m.start())
                if r and r[2] == 'string':
                    raise LiftError('%s: only defined inside a PHP quoted string (line %d); JS built up in PHP strings '
                                    'cannot be lifted, cut it by your own anchors' % (name, _line(s, m.start())))
        raise LiftError(_not_found(s, name, lang))
    if nth is None:
        if len(cands) > 1:
            lines = ', '.join(str(_line(text, c[0])) for c in cands)
            raise LiftError('%s is defined %d times (lines %s): pass nth, after or within' % (name, len(cands), lines))
        pick = cands[0]
    else:
        if not 1 <= nth <= len(cands):
            raise LiftError('%s: nth=%d but %d definition(s) found' % (name, nth, len(cands)))
        pick = cands[nth - 1]
    st, en, kd = pick
    out = s[st:en]
    if max_len and len(out) > max_len:
        raise LiftError('%s lifted %d chars, over max %d (line %d)' % (name, len(out), max_len, _line(text, st)))
    return {'text': out, 'start': st, 'end': en, 'line': _line(text, st), 'kind': kd}


def _not_found(s, name, lang):
    ids = set(re.findall(r'function\s+&?\s*([A-Za-z_$][\w$]*)', s))
    near = difflib.get_close_matches(name, ids, n=3, cutoff=0.75)
    return '%s: no definition found%s' % (name, (' (did you mean %s?)' % ', '.join(near)) if near else '')


def lift(text, name, lang='js', eol='keep', **kw):
    t = find(text, name, lang=lang, **kw)['text']
    return _set_eol(t, eol)


def lift_file(path, name, lang=None, eol='keep', **kw):
    return lift(read(path), name, lang=lang or lang_of(path), eol=eol, **kw)


def _set_eol(t, eol):
    if eol == 'keep':
        return t
    t = t.replace('\r\n', '\n')
    return t.replace('\n', '\r\n') if eol == 'crlf' else t


def count_eol(text, old):
    """Count OLD in TEXT as written, then with its line endings swapped (LF <-> CRLF).
    Returns {'count', 'form', 'index'} for the first form found exactly once, else the as-written count."""
    forms = [old]
    lf = old.replace('\r\n', '\n')
    forms += [lf, lf.replace('\n', '\r\n')]
    first = None
    for f in dict.fromkeys(forms):
        c = text.count(f)
        if first is None:
            first = {'count': c, 'form': f, 'index': text.find(f)}
        if c == 1:
            return {'count': 1, 'form': f, 'index': text.find(f)}
    return first


def replace_once(text, old, new):
    """Replace OLD exactly once, written with LF or CRLF alike; NEW gets the same line endings as the match."""
    k = count_eol(text, old)
    if k['count'] != 1:
        raise LiftError('anchor found %d times (it must be found once): %r' % (k['count'], old[:100]))
    form = k['form']
    nw = new
    if form != old:
        nw = new.replace('\r\n', '\n')
        if '\r\n' in form:
            nw = nw.replace('\n', '\r\n')
    return text[:k['index']] + nw + text[k['index'] + len(form):]


# ---------------------------------------------------------------- CLI -------------------------------------------
def _main(argv):
    import argparse
    ap = argparse.ArgumentParser(prog='pnblift', description='Lift definitions out of an app file by name.')
    ap.add_argument('file')
    ap.add_argument('names', nargs='+')
    ap.add_argument('--lang', choices=('js', 'php', 'php-js'))
    ap.add_argument('--kind', choices=('fn', 'var'), default='fn')
    ap.add_argument('--nth', type=int)
    ap.add_argument('--after')
    ap.add_argument('--within')
    ap.add_argument('--eol', choices=('keep', 'lf', 'crlf'), default='keep')
    ap.add_argument('--max', type=int, dest='max_len')
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--out')
    a = ap.parse_args(argv)
    text = read(a.file)
    lang = a.lang or lang_of(a.file)
    res, bad = {}, 0
    for nm in a.names:
        try:
            r = find(text, nm, lang=lang, kind=a.kind, nth=a.nth, after=a.after, within=a.within, max_len=a.max_len)
            r['text'] = _set_eol(r['text'], a.eol)
            res[nm] = r
        except LiftError as e:
            res[nm] = {'error': str(e)}
            bad += 1
    if a.json or len(a.names) > 1:
        data = json.dumps(res, ensure_ascii=True).encode('ascii')
    else:
        r = res[a.names[0]]
        if 'error' in r:
            sys.stderr.write('pnblift: %s\n' % r['error'])
            return 2
        data = r['text'].encode('utf-8', 'surrogateescape')
    if a.out:
        with open(a.out, 'wb') as f:
            f.write(data)
    else:
        sys.stdout.buffer.write(data)
    for nm, r in res.items():
        if 'error' in r:
            sys.stderr.write('pnblift: %s\n' % r['error'])
    return 2 if bad else 0


if __name__ == '__main__':
    sys.exit(_main(sys.argv[1:]))
