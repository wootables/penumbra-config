# Random filters with parentheses, quotes, //exact// and /patterns/, each with the rows it must find worked out from its own tree;
# read by the page's parser (chakra.dll), the server's filter and the schedules' conditions (functions lifted by pivotparity\extract_mirror.php).
#   py -3 t_random.py <build> [n] [seed]
import json, os, random, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.stdout.reconfigure(encoding='utf-8')
build = sys.argv[1].replace('\\', '/'); n = int(sys.argv[2]) if len(sys.argv) > 2 else 1200; rnd = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 7)
OUT = os.environ.get('NT_OUT') or __import__('tempfile').gettempdir(); TESTS = os.path.dirname(H); PHPD = (os.environ.get('NT_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
PHP = [os.path.join(PHPD, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(PHPD, 'ext').replace('\\', '/'), '-d', 'extension=mbstring']
ROWS = [{'ID': 'R1', 'TITLE': 'Grant award', 'DEPT': '5', 'NOTE': 'and more (a)'}, {'ID': 'R2', 'TITLE': 'Final report', 'DEPT': '5', 'NOTE': "Don't wait"}, {'ID': 'R3', 'TITLE': 'award of a Grant', 'DEPT': '7', 'NOTE': 'http://x.edu/a and b'},
        {'ID': 'R4', 'TITLE': 'Other or none', 'DEPT': '7', 'NOTE': ''}, {'ID': 'R5', 'TITLE': 'Grant award (2)', 'DEPT': '9', 'NOTE': 'x = 5'}, {'ID': 'R6', 'TITLE': 'final', 'DEPT': '9', 'NOTE': 'report and grant'}]
# periods, ranges of numbers and one value of a list (2026-12-23): the schedules' conditions read none of them, nor AMT >= 100 and <= 1000
MORE = {'DAY': ('2026-01-15', '2026-07-01', '2025-12-31', '', '2024-02-29', '2026-01-31'), 'AMT': ('50', '150', '$1,200', '', '999', '150'),
        'PEOPLE': ('Jones, Jacob; Smith, Ann', 'Smith, Ann', '', 'Lee, Kim; Jones, Jacob', 'Jones', 'Lee, Kim')}
for i, r in enumerate(ROWS):
    for k in MORE: r[k] = MORE[k][i]
low = lambda s: s.lower()
def on(*ids): return lambda r: r['ID'] in ids
def anyc(f): return lambda r: any(f(v) for v in r.values())
def T(q, f): return (q, f)
TERMS = [T('"Grant award"', anyc(lambda v: 'grant award' in low(v))), T("'Final report'", anyc(lambda v: 'final report' in low(v))), T('"award of"', anyc(lambda v: 'award of' in low(v))), T("'or none'", anyc(lambda v: 'or none' in low(v))),
         T('"and more (a)"', anyc(lambda v: 'and more (a)' in low(v))), T('//Grant award//', anyc(lambda v: low(v) == 'grant award')), T('//final//', anyc(lambda v: low(v) == 'final')), T('//http://x.edu/a and b//', anyc(lambda v: v == 'http://x.edu/a and b')),
         T('/^grant a/i', anyc(lambda v: re.search('^grant a', v, re.I) is not None)), T('/ report$/', anyc(lambda v: re.search(' report$', v) is not None)), T('DEPT = 5', lambda r: r['DEPT'] == '5'), T('DEPT != 7', lambda r: r['DEPT'] != '7'), T('DEPT>5', lambda r: int(r['DEPT']) > 5),
         T("TITLE = 'Grant award'", lambda r: low(r['TITLE']) == 'grant award'), T('{TITLE} = "Final report"', lambda r: low(r['TITLE']) == 'final report'), T("TITLE contains 'award'", lambda r: 'award' in low(r['TITLE'])), T('TITLE != "Grant award"', lambda r: low(r['TITLE']) != 'grant award'),
         T('NOTE = //http://x.edu/a and b//', lambda r: r['NOTE'] == 'http://x.edu/a and b'), T("NOTE contains \"Don't\"", lambda r: "don't" in low(r['NOTE'])), T('NOTE = /and/', lambda r: 'and' in r['NOTE']), T('NOTE = empty', lambda r: r['NOTE'] == ''), T('TITLE=/^(?:Grant award|final)$/', lambda r: re.search('^(?:Grant award|final)$', r['TITLE']) is not None)]
TERMS += [T('DAY:fy = FY26', on('R1', 'R3', 'R6')), T("{DAY:ym} = 'Jan 2026'", on('R1', 'R6')), T("DAY:ym >= 'Jan 2026'", on('R1', 'R2', 'R6')), T('{DAY:fy} != FY26', on('R2', 'R4', 'R5')), T('DAY:year = 2026', on('R1', 'R2', 'R6')),
          T("PEOPLE:dsemi = 'Jones, Jacob'", on('R1', 'R4')), T("{PEOPLE:dsemi} contains 'Jones'", on('R1', 'R4', 'R5')), T('DAY:year = empty', on('R4')),
          T('AMT >= 100 and <= 1000', on('R2', 'R5', 'R6')), T('AMT > 50 and < 1200', on('R2', 'R5', 'R6')), T('{DAY:year} >= 2024 and <= 2025', on('R3', 'R5'))]
# a blank written as '' or "", also right before a ")" (2026-12-23)
TERMS += [T("NOTE = ''", on('R4')), T('NOTE != ""', on('R1', 'R2', 'R3', 'R5', 'R6')), T("{PEOPLE} != ''", on('R1', 'R2', 'R4', 'R5', 'R6')), T('AMT = ""', on('R4')), T("DAY:year != ''", on('R1', 'R2', 'R3', 'R5', 'R6'))]
def tree(d):
    if d == 0 or rnd.random() < .3: return ('t', rnd.choice(TERMS))
    return (rnd.choice(('and', 'or')), [tree(d - 1) for _ in range(rnd.choice((2, 2, 3)))])
def text(t, up=None):
    if t[0] == 't':
        q = t[1][0]
        return ('(' + rnd.choice(('', ' ')) + q + rnd.choice(('', ' ')) + ')') if rnd.random() < .12 else q
    s = (' ' + rnd.choice((t[0], t[0].upper())) + ' ').join(text(x, t[0]) for x in t[1])
    if (up == 'and' and t[0] == 'or') or rnd.random() < .3: s = '(' + rnd.choice(('', '', ' ')) + s + rnd.choice(('', '', ' ')) + ')'
    return s
def ev(t, r): return t[1][1](r) if t[0] == 't' else (all if t[0] == 'and' else any)(ev(x, r) for x in t[1])
Q = []
while len(Q) < n:
    t = tree(rnd.choice((1, 2, 2, 3))); Q.append([text(t), ','.join(r['ID'] for r in ROWS if ev(t, r))])
work = os.path.join(OUT, 'fuzz_%d' % os.getpid()); mirror = work + '_m.php'
r = subprocess.run(PHP + [os.path.join(TESTS, 'pivotparity', 'extract_mirror.php'), build + '/schedule_runner.php', mirror], capture_output=True)
if not os.path.isfile(mirror): raise SystemExit('BUG mirror: ' + (r.stdout + r.stderr).decode('utf-8', 'replace')[-300:])
json.dump({'rows': ROWS, 'q': Q}, open(work + '.json', 'w', encoding='utf-8'))
open(work + '.php', 'w', encoding='utf-8').write(r'''<?php error_reporting(E_ALL & ~E_DEPRECATED & ~E_NOTICE & ~E_WARNING); require $argv[1]; if (!function_exists('php_apply_search_filter')) require $argv[2];
$d = json_decode(file_get_contents($argv[3]), true); $o = array('s' => array(), 'f' => array());
foreach ($d['q'] as $c) { $a = array(); foreach (php_apply_search_filter($d['rows'], 'standard', $c[0]) as $r) $a[] = $r['ID']; $o['s'][] = implode(',', $a);
  $t = parse_format_condition($c[0], array_keys($d['rows'][0])); $a = array(); foreach ($d['rows'] as $r) if (evaluate_format_condition($r, $t)) $a[] = $r['ID']; $o['f'][] = implode(',', $a); }
echo json_encode($o);''')
r = subprocess.run(PHP + [work + '.php', mirror, os.path.join(build, 'penumbra_search.php'), work + '.json'], capture_output=True)
got = json.loads(r.stdout.decode('utf-8')); import core
rt = core.make(build)
# the periods' table, whole (core.py lifts its first line only)
mj = open(build + '/js/main.js', encoding='utf-8', errors='surrogateescape').read().replace('\r', ''); i = mj.index('var PENUMBRA_PIVOT_SPLITS = '); rt.run(mj[i:mj.index('\n    })();\n', i)] + '\n    })();', 'splits')
import io, contextlib
buf = io.StringIO()
rt.run('var FZ = ' + json.dumps({'rows': ROWS, 'q': Q}) + ';', 'fz')
out = rt.run('setRows(FZ.rows); var FZO = FZ.q.map(function (c) { var g; try { g = search(c[0]); } catch (e) { g = "ERR " + e.message; } return g === "(none)" ? "" : g; }); JSON.stringify(FZO);', 'fz2')
if not isinstance(out, str):
    raise SystemExit('the runtime gave back %r' % (type(out),))
got['p'] = json.loads(out)
bad = {}
for e, name in (('p', 'page'), ('s', 'server'), ('f', 'conditions')):
    w = [(Q[i][0], got[e][i], Q[i][1]) for i in range(n) if got[e][i] != Q[i][1]]; bad[e] = w
    print('  ok  %s: %d of %d random filters read as written' % (name, n - len(w), n) if not w else '  BUG %s: %d of %d random filters read differently' % (name, len(w), n))
    for x in w[:12]: print('        %s\n            got %s  want %s' % x)
for x in ('.json', '.php', '_m.php'): os.remove(work + x)
sys.exit(1 if any(bad.values()) else 0)
