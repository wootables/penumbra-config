# saved_texts.py : what people have saved, worked out by two builds and compared.     py -3 saved_texts.py <old build> <new build> [--today] [--ids]
# Every different Custom Code, subtitle and title of today's reports and of the versions before them (the audit table) goes through the three snippet engines of both
# builds: the page's (a), the subtitle's and info box's (b), the mail's (c). Then the table rules and charts each build reads in them, the texts behind the info box
# links, and those texts through (b). About a minute and a half for 580 texts; --today: only the texts in use, a quarter of that.
# Run it before a change to a parser goes live. corpus.json holds what we thought of, this holds what people wrote: on 2026-12-25 a new rule for apostrophes passed the
# corpus and every suite, and five reports would have lost their info box.
# It only reads the newest nightly backup. Rows are made up under the reports' own column names; the texts stay in a temp folder that goes at the end. The list names
# reports and shows a few characters round a difference (--ids: the names alone). It is for a person to read: what is meant to change stands in it too, so it is not red.
import collections, difflib, gzip, hashlib, html, json, os, random, re, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding='utf-8'); H = os.path.dirname(os.path.abspath(__file__)); SHARE = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
sys.path.append(os.path.join(SHARE, 'penumbra_tests', '_lib')); import pnbserve   # ends the browsers and deletes their folders (_lib\README.md)
a = [x for x in sys.argv[1:] if not x.startswith('--')]
if len(a) != 2: raise SystemExit('py -3 saved_texts.py <old build> <new build> [--today] [--ids]')
OLD, NEW = (os.path.abspath(x) for x in a); PHPD = os.environ.get('PNB_PHP') or SHARE
PHP = [os.path.join(PHPD, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(PHPD, 'ext'), '-d', 'extension=mbstring', '-d', 'extension=pdo_sqlite', '-d', 'memory_limit=2G']
EDGE = [p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p)][0]
ENV = dict(os.environ); ENV.pop('__COMPAT_LAYER', None); T = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_savedtexts_')); LIBS = '''jquery-3.7.1.min.js jquery-ui.min.js moment.min.js pako.min.js codemirror.min.js sql.min.js
 show-hint.js foldcode.js foldgutter.js brace-fold.js comment-fold.js placeholder.js penumbra_snippet_help.js purify.min.js penumbra_template.js'''.split()

# ---- the texts, from the backup
def texts():
    r0 = os.path.join(SHARE, 'penumbra_backups'); B = os.path.join(r0, sorted(x for x in os.listdir(r0) if re.match(r'\d{4}-\d\d-\d\d_\d{4}$', x))[-1]); print('backup', os.path.basename(B))
    def rows(t):
        for f in sorted(x for x in os.listdir(B) if x.startswith(t + '.') and x.endswith('.jsonl.gz')):
            with gzip.open(os.path.join(B, f), 'rt', encoding='utf-8') as h:
                cols = [c['name'] for c in json.loads(h.readline())['columns']]
                for l in h:
                    r = json.loads(l)
                    if isinstance(r, list): yield dict(zip(cols, r))
    cases, have, names, KEYS = [], set(), collections.Counter(), ('reportSnippet', 'reportSubtitle', 'reportTitle')
    def name(n):
        n = re.sub(r'\s+', ' ', n).strip().upper()
        if re.fullmatch(r"[A-Z][A-Z0-9_ .()/&%#'-]{0,59}", n) and n not in ('ALL', 'AND', 'OR', 'NOW', 'TODAY', 'N/A'): names[n] += 1
    def take(who, k, t):
        h = hashlib.md5(t.encode()).hexdigest()
        if h in have or not re.search(r'\w\(|\{', t): return
        have.add(h); cases.append({'id': '%s %s %d' % (who, k[6:].lower(), len(cases)), 'snippet': t})
        for m in re.findall(r'''(?i)\b(?:sum|avg|min|max|median|mode|lookup|sparkline|date_format|date_diff|distinct)\(\s*\{?([A-Za-z][\w ./&%#()'-]*?)\}?\s*[,)]''', t): name(m)
        for m in re.findall(r'(?i)\b(?:rank|percentile)\(\s*[\d.]+\s*,\s*\{?([A-Za-z][\w ]*?)\}?\s*[,)]', t): name(m)
        for m in re.findall(r'\{([A-Za-z][^{}:;]*?)\}|\b([A-Z][A-Z0-9_]{2,})\s*(?:=|!=|<|>|contains)', t): name(m[0] or m[1])
    def dig(o, who, d=0):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in KEYS and isinstance(v, str): take(who, k, v)
                else: dig(v, who, d + 1)
        elif isinstance(o, list):
            for v in o: dig(v, who, d + 1)
        elif isinstance(o, str) and 'report' in o and o[:1] in '{["' and d < 6:
            try: dig(json.loads(o), who, d + 1)
            except ValueError: pass
    for r in rows('PENUMBRA_REPORTS'):
        try: s = json.loads(r.get('STATE_DATA') or '{}')
        except ValueError: continue
        for m in re.findall(r'(?i)\bAS\s+(?:"([^"]+)"|([A-Za-z]\w*))', str(s.get('query') or '')): name(m[0] or m[1])
        for k in KEYS:
            if isinstance(s.get(k), str): take(r.get('SHORT_ID') or r.get('ID'), k, s[k])
    n = len(cases)
    if '--today' not in sys.argv:
        for r in rows('PENUMBRA_AUDIT'):
            for k in ('BEFORE', 'AFTER', 'SOURCE_DATA'):
                if isinstance(r.get(k), str) and '"report' in r[k]: dig(r[k], r.get('REPORT_ID') or r.get('SHORT_ID') or r.get('ID'))
    print(n, 'texts in use,', len(cases), 'in all'); return cases, [x for x, _ in names.most_common(400)]
rnd = random.Random(1); WORDS = 'Open|Closed|Pending|O&#039;Brien|Smith, Ann|Lee (Bo)|R&amp;D|College of Engineering|N/A||5-10|A|Yes|No|&lt;50%|Dean&#039;s pick'.split('|')
def val(n):
    for p, v in ((r'DATE|_DT$|DEADLINE|\bDUE\b|_ON$', ['12/31/2026', '01/15/2026', '10/03/2025', '07/01/2024', '']), (r'PCT|PERCENT|RATE|%', ['12.5%', '100%', '0%', '', '45%']), (r'FY|YEAR', ['2024', '2025', '2026', '2027']),
                 (r'AMOUNT|AMT|COST|DOLLAR|FUND|EXPEN|BUDGET|AWARDED|REQUESTED|FEE|BALANCE|\$', ['$1,250.50', '$300.00', '($75.25)', '2,000,000', '$0.00', '', '$98,765.43']), (r'COUNT|CNT|NUM|NBR|TOTAL|DAYS|QTY|SEQ|_ID$|^ID$|HOURS|SCORE', ['1', '7', '12', '365', '0', '1,204', '-3', ''])):
        if re.search(p, n): return rnd.choice(v)
    return rnd.choice(WORDS)

# ---- the engines
INJ = '\n'.join(re.findall(r'^\$inject(?:A)? \+= "`r`n(.*)"\s*$', open(os.path.join(H, 'run_parity.ps1'), encoding='utf-8-sig').read(), re.M)).replace('`', ''); ANCHOR = '$(document).ready(function () {'
RULES = "return '<pre>' + JSON.stringify([conditionalFormattingRules, rewriteRules, Array.prototype.map.call(el.querySelectorAll('[data-action-name=infobox]'), function (x) { var k = x.getAttribute('data-action-value'), g = _infoboxContentRegistry[k]; return [x.textContent, x.getAttribute('data-action-mode'), g ? g.snippet : k]; })]).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';"
patched, lock = {}, threading.Lock()
def script(build, rules):   # main.js with the suite's two entry points in it; with rules, engine a answers with what it read
    with lock:
        if (build, rules) not in patched:
            src = open(os.path.join(build, 'js', 'main.js'), encoding='utf-8', newline='').read(); i = src.index(ANCHOR) + len(ANCHOR); inj = INJ
            if rules: assert inj.count('return el.innerHTML;') == 1; inj = inj.replace('return el.innerHTML;', RULES)
            p = os.path.join(T, 'main_%d.js' % len(patched)); open(p, 'w', encoding='utf-8', newline='').write(src[:i] + inj + src[i:]); patched[build, rules] = p
        return patched[build, rules]
def folder(corpus, build):
    d = tempfile.mkdtemp(dir=T); t = json.dumps(corpus, ensure_ascii=False)
    open(os.path.join(d, 'corpus.json'), 'w', encoding='utf-8').write(t); open(os.path.join(d, 'corpus_inline.js'), 'w', encoding='utf-8').write('window.__CORPUS = ' + t + ';'); return d
def page(corpus, build, e, rules=False):
    d = folder(corpus, build); shutil.copy2(os.path.join(H, 'harness_%s.html' % e), d); os.link(script(build, rules), os.path.join(d, 'main_patched.js'))
    for f in LIBS:
        p = os.path.join(build, 'js', f); shutil.copy2(p if os.path.exists(p) else os.path.join(H, f), os.path.join(d, f))
    dom = os.path.join(d, 'dom.txt'); s = ''
    with open(dom, 'wb') as f:
        p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(d, 'prof'), '--virtual-time-budget=20000', '--dump-dom',
                              'file:///' + d.replace('\\', '/') + '/harness_' + e + '.html?unit=Engineering'], stdout=f, stderr=subprocess.DEVNULL, env=ENV)
        t0 = time.time()
        while time.time() - t0 < 170:
            time.sleep(0.4); s = open(dom, encoding='utf-8', errors='replace').read()
            if 'RESULTS_JSON:' in s and s.rstrip().endswith('</html>') or p.poll() is not None and time.time() - t0 > 6: break
    pnbserve.end(d, p)      # comes back when this browser is gone. With taskkill alone up to 27 were there at once while the CPU was full, with 17 GB: the page file filled C: (2026-12-29)
    m = re.search(r'<pre id="out">(.*?)</pre>', s, re.S); t = html.unescape(m.group(1)) if m else ''
    if not t.startswith('RESULTS_JSON:'): raise SystemExit('FATAL: no answer from engine %s of %s: %s' % (e, build, t[:300]))
    return json.loads(t[13:])['cases']
def mail(corpus, build):
    d = folder(corpus, build); [shutil.copy2(os.path.join(H, f), d) for f in ('extract_engine_c.php', 'run_engine_c.php')]
    # the runner's own answers, then what its scans of the table rules and charts read
    open(os.path.join(d, 'rules.php'), 'w', encoding='utf-8').write(r'''<?php ob_start(); $argv[1] = getenv('PNB_APP'); require __DIR__ . '/run_engine_c.php'; ob_end_clean(); $o = array();
foreach ($corpus['cases'] as $c) { $x = array(); foreach (array('parse_format_rules', 'parse_heatmap_rules', 'parse_rewrite_rules') as $f) { try { $x[] = $f($c['snippet']); } catch (Throwable $e) { $x[] = $e->getMessage(); } }
    $v = penumbra_vis_extract($c['snippet']); $x[] = array($v['text'], array_map(function ($y) { return array($y, penumbra_vis_call_args($y)); }, $v['calls'])); $o[] = $x; }
file_put_contents(__DIR__ . '/rules.json', json_encode($o, JSON_INVALID_UTF8_SUBSTITUTE));''')
    for c in ([d + '/extract_engine_c.php', os.path.join(build, 'schedule_runner.php'), d + '/engineC_functions.php'], [d + '/rules.php']):
        r = subprocess.run(PHP + c, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, cwd=d, env=dict(ENV, PNB_APP=build)); t = r.stdout.decode('utf-8', 'replace')
        if r.returncode or 'FATAL' in t: raise SystemExit('FATAL: the mail engine of %s: %s' % (build, t[-600:]))
    return json.load(open(d + '/result_c.json', encoding='utf-8')), json.load(open(d + '/rules.json', encoding='utf-8'))
def said(x): return 'ERROR ' + str(x['error'])[:200] if x.get('error') else str(x.get('out', ''))

# ---- run and compare
plain = lambda s: re.sub(r'\b\d{13}\b|(?<=[-_])[a-z0-9]{6,12}(?=[\\"\s>])|\b\d{1,2}:\d\d(?::\d\d)?\b| style="transform: scale\([^"]*"', '~', s).replace('body~>', 'body">').replace('body"~>', 'body">')   # ids made anew each time, the clock, a slide fitted a moment later
def compare(what, ids, old, new):
    n = 0
    for i, o, w in zip(ids, old, new):
        if plain(o) == plain(w): continue
        n += 1; print('  %s, %s' % (i, what), end='')
        if '--ids' in sys.argv: print(); continue
        k = next((k for k in range(min(len(o), len(w))) if o[k] != w[k]), min(len(o), len(w))); f = lambda s: s[max(0, k - 50):k + 110].replace('\n', ' ').replace('\r', '').replace('\x02', '')
        print(' (%d and %d characters)\n      old ...%s\n      new ...%s' % (len(o), len(w), f(o), f(w)))
    print('%-58s %4d of %4d the same' % (what, len(ids) - n, len(ids)), flush=True); return n
try:
    cases, cols = texts(); mk = lambda c: {'columns': cols, 'rows': ROWS, 'promptValues': ['Engineering', '2026'], 'promptNamed': {'unit': 'Engineering', 'fy': '2026', 'kw': 'a < b'}, 'reportMeta': {'subtitle': 's', 'search': '', 'rowlimit': '100'}, 'cases': c}
    ROWS = [{c: val(c) for c in cols} for _ in range(14)]; ids = [c['id'] for c in cases]; parts = [cases[i:i + 100] for i in range(0, len(cases), 100)]
    with ThreadPoolExecutor(4) as ex:
        C = {b: ex.submit(mail, mk(cases), b) for b in (OLD, NEW)}
        P = {(b, e): [ex.submit(page, mk(p), b, e[0], e == 'a rules') for p in parts] for e in ('a', 'b', 'a rules') for b in (OLD, NEW)}
        C = {k: v.result() for k, v in C.items()}; P = {k: [said(y) for x in v for y in x.result()] for k, v in P.items()}
        n = [compare('the page', ids, P[OLD, 'a'], P[NEW, 'a']), compare('as a subtitle or in an info box', ids, P[OLD, 'b'], P[NEW, 'b']), compare('the mail', ids, [said(x) for x in C[OLD][0]], [said(x) for x in C[NEW][0]]),
             compare('table rules and info boxes read by the page', ids, P[OLD, 'a rules'], P[NEW, 'a rules']), compare('table rules and charts read by the mail', ids, [json.dumps(x, ensure_ascii=False) for x in C[OLD][1]], [json.dumps(x, ensure_ascii=False) for x in C[NEW][1]])]
        box = {}   # the texts behind the links, as the old build reads them
        for i, t in zip(ids, P[OLD, 'a rules']):
            m = re.search(r'<pre>(.*)</pre>', t, re.S)
            for x in json.loads(html.unescape(m.group(1)))[2] if m else []: box.setdefault(plain(str(x[2])), ('box of ' + i, str(x[2])))
        B = [{'id': i, 'snippet': t} for i, t in box.values()]
        if B:
            X, Y = ex.submit(page, mk(B), OLD, 'b'), ex.submit(page, mk(B), NEW, 'b'); n.append(compare('the info boxes\' texts', [x['id'] for x in B], [said(x) for x in X.result()], [said(x) for x in Y.result()]))
    print('READ THE LIST: %d differences' % sum(n) if sum(n) else 'ALL THE SAME')
finally: pnbserve.end(T)
