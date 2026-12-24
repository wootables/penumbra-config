# t_diffjs: main.js _pnbDiffNormalizeCell, the page's twin of schedule_runner.php penumbra_diff_normalize_cell (the Snapshot
# Manager and the e-mail must agree), run in a real JS engine: headless Edge on a file:// page in a throwaway profile.
# Stage and base (git) side by side, and the WHOLE stage main.js parsed (new Function: parsed, never run) - a syntax
# error there would break every page.
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)

sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # run under -I: PYTHONIOENCODING is ignored
APP =os.environ['PNB_APP'].replace('\\', '/').rstrip('/') + '/'
BASE = os.environ['PNB_BASE'].replace('\\', '/').rstrip('/') + '/'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
P = F = 0


def ok(c, label, got=None):
    global P, F
    if c:
        P += 1
        print('  ok   ' + label)
    else:
        F += 1
        print('  FAIL ' + label + ('' if got is None else '  got: ' + json.dumps(got, ensure_ascii=False)[:600]))


def lift(src, name):
    i = src.find('function ' + name + '(')
    if i < 0:
        return None
    d = 0
    for k in range(src.index('{', i), len(src)):
        if src[k] == '{':
            d += 1
        elif src[k] == '}':
            d -= 1
            if d == 0:
                return src[i:k + 1]
    return None


stage_js = open(APP + 'js/main.js', 'rb').read().decode('utf-8', 'surrogateescape')
base_js = open(BASE + 'js/main.js', 'rb').read().decode('utf-8', 'surrogateescape')
s_norm, s_c1, b_norm = lift(stage_js, '_pnbDiffNormalizeCell'), lift(stage_js, '_pnbC1As1252'), lift(base_js, '_pnbDiffNormalizeCell')
ok(s_norm and s_c1 and b_norm, 'lifted: stage _pnbDiffNormalizeCell + _pnbC1As1252, base _pnbDiffNormalizeCell')
ok(lift(base_js, '_pnbC1As1252') is None, 'base: no C1 reading in the page compare')
if not (s_norm and s_c1 and b_norm):
    print('PASS %d   FAIL %d' % (P, F)); sys.exit(1)

# the 1252 reading of 0x80-0x9F, from Python's codec (the five undefined bytes stay U+0081 ...)
want_c1 = []
for b in range(0x80, 0xA0):
    try:
        want_c1.append('a' + bytes([b]).decode('cp1252') + 'b')
    except UnicodeDecodeError:
        want_c1.append('a' + chr(b) + 'b')
link = ('@@HTML<a href="https://oitras.oit.ncsu.edu/resolver/103?id=P12345678" target="_new" '
        'title="View the project record (requires proper access)" class="resolver-link">P12345678</a>')
cases = ['St. Jude Children\u0092s \u0096 \u00805', 'St. Jude Children\u2019s \u2013 \u20ac5', 'Aret\u00e9 \u2019 \u4e01 \u00a9 \u00a0',
         '', 'plain', link, link + ' \u0092', link + ' \u2019', '@@HTML<b>x</b>', None]

tmp = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_mcpjs_'))
try:
    shutil.copyfile(APP + 'js/main.js', os.path.join(tmp, 'stage_main.js'))
    shutil.copyfile(BASE + 'js/main.js', os.path.join(tmp, 'base_main.js'))
    page = ('<!doctype html><meta charset="utf-8"><body><script>\n'
            'var OUT = {};\n'
            'try {\n'
            'var S = (function () { ' + s_norm + '\n' + s_c1 + '\n return _pnbDiffNormalizeCell; })();\n'
            'var B = (function () { ' + b_norm + '\n return _pnbDiffNormalizeCell; })();\n'
            'var CASES = ' + json.dumps(cases) + ';\n'
            'OUT.cases = CASES.map(function (c) { return [S(c), B(c)]; });\n'
            'OUT.c1 = []; for (var b = 0x80; b <= 0x9F; b++) OUT.c1.push(S("a" + String.fromCharCode(b) + "b"));\n'
            'var t0 = performance.now(); for (var k = 0; k < 200000; k++) S("Plain value " + k); OUT.msNew = performance.now() - t0;\n'
            't0 = performance.now(); for (k = 0; k < 200000; k++) B("Plain value " + k); OUT.msOld = performance.now() - t0;\n'
            '} catch (e) { OUT.err = String(e); }\n'
            'function parseCheck(path) {\n'
            '  try { var x = new XMLHttpRequest(); x.open("GET", path, false); x.overrideMimeType("text/plain; charset=utf-8"); x.send();\n'
            '        var src = x.responseText; new Function(src); return "OK " + src.length; } catch (e) { return e.name + ": " + e.message; }\n'
            '}\n'
            'OUT.parseStage = parseCheck("stage_main.js"); OUT.parseBase = parseCheck("base_main.js");\n'
            'document.body.textContent = "RESULT:" + JSON.stringify(OUT);\n'
            '</script></body>')
    hp = os.path.join(tmp, 't.html')
    open(hp, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
                        '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(tmp, 'profile'),
                        '--dump-dom', 'file:///' + hp.replace('\\', '/')],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
    dom = r.stdout.decode('utf-8', 'replace')
    m = re.search(r'RESULT:(\{.*\})', dom, re.S)
    ok(m is not None, 'headless Edge ran the page', dom[-400:] + r.stderr.decode('utf-8', 'replace')[-400:])
    if m:
        out = json.loads(html.unescape(m.group(1)))
        ok('err' not in out, 'no exception in the page', out.get('err'))
        cs = out.get('cases', [])
        get = lambda i, w: cs[i][w] if i < len(cs) else None
        ok(get(0, 0) == get(1, 0) and get(0, 1) != get(1, 1), 'old and new readings of one PINS cell: equal now, different in base', cs[:2])
        ok(out.get('c1') == want_c1, 'each U+0080-U+009F compares as the 1252 character of its byte (Python\'s cp1252); the five undefined stay', out.get('c1'))
        ok(all(c[0] == c[1] for i, c in enumerate(cs) if i not in (0, 6)), 'every case without a C1 character: exactly as before', cs)
        ok(get(5, 0) == 'P12345678' and get(6, 0) == get(7, 0), 'a resolver link compares as its ID; with a C1 character too', cs[5:8])
        ok(get(9, 0) == '' and get(3, 0) == '', 'null and empty compare as empty')
        ok(out.get('msNew', 1e9) < out.get('msOld', 0) * 3 + 100, '200,000 cells: %.0f ms (before: %.0f ms)' % (out.get('msNew', -1), out.get('msOld', -1)))
        ok(str(out.get('parseStage', '')).startswith('OK ') and str(out.get('parseBase', '')).startswith('OK '),
           'the whole stage main.js parses (base too): ' + str(out.get('parseStage')), [out.get('parseStage'), out.get('parseBase')])
finally:
    pnbserve.end(tmp)
print('PASS %d   FAIL %d' % (P, F))
sys.exit(1 if F else 0)
