# =============================================================================
# THE JOURNAL PANEL'S LISTS, 200 AT A TIME ("jmore", 2026-12-26): the Notes tab and the Toggle History draw 200, with Show 200 more and
# Show all under them; every note is loaded, and the filter looks through all of them; threads with something new come first. README section 5.
#
#   py -3 run.py                   everything, on the live webroot (about a minute)
#   py -3 run.py --app D           a build laid out like the webroot (all of it: the server part loads its PHP)
#   py -3 run.py --only a,b        these parts: page, foxpage, files, server, edge, firefox, looks
#   py -3 run.py --mutants         the planted breaks, each must turn its checks red (about five minutes)
#
# page     tests.js in headless Edge under virtual time: index.php's own panel, the whole js/penumbra_journal.js, main.js's own helpers (lab.py)
# foxpage  the same tests.js in the installed Firefox, on its real clock (part_fox.py)
# files    files_tests.js: files added on the Files tab (addfiles) while most notes are not drawn, on the jfiles suite's page for it (part_files.py)
# server   t_srv.php: the list action's word on what is new to the reader, on ntsweep's Oracle stand-in (jf_head.php)
# edge, firefox, looks   part_input.py: a real mouse and real keys (daybox's keys.py); the New mark and the line in every theme and width
# Needs the folders jfiles, ntsweep, daybox and _lib beside this one. Writes under %TEMP% only, and removes it.
# =============================================================================
import atexit, os, re, shutil, subprocess, sys, tempfile, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
sys.stdout.reconfigure(encoding='utf-8')
import lab
a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
app, only = opt('--app', opt('--dir', lab.LIVE)), opt('--only')
app = app if app.startswith('\\\\') else os.path.abspath(app)
FLOOR = {'page': 103, 'foxpage': 103, 'files': 14, 'server': 11, 'edge': 16, 'firefox': 16, 'looks': 12}   # fewer checks than this is red: one that never ran is not green
env = dict(os.environ, PYTHONIOENCODING='utf-8', PNB_TESTS=lab.TESTS); env.pop('__COMPAT_LAYER', None)
env['NT_OUT'] = tempfile.mkdtemp(prefix='pnbjs_'); atexit.register(shutil.rmtree, env['NT_OUT'], True)   # where jf_head.php puts its files
def sub(c, wait=400):
    try: r = subprocess.run(c, capture_output=True, env=env, cwd=HERE, timeout=wait); return (r.stdout + r.stderr).decode('utf-8', 'replace')
    except subprocess.TimeoutExpired as x: return (x.stdout or b'').decode('utf-8', 'replace') + '\nTIMED OUT'
PHP = [lab.PHP, '-n', os.path.join(HERE, 't_srv.php'), app]
if '--mutants' in a:
    out = sub([sys.executable, os.path.join(HERE, 'mutants.py'), '--app', app], 2400); print(out.strip()); bad = 'RESULT: GREEN' not in out
    names = sub(PHP + ['names']).strip().split('\n')[-1].split(',')
    red = dict(x.split('=') for x in open(os.path.join(HERE, 't_srv.red'), encoding='utf-8').read().split())
    def srv(n): o = sub(PHP + [n]); b = re.findall(r'(?m)^BUG\s+(\S+)', o); return n, red.get(n) in b, b
    import part_faults
    def inp(n):
        o = sub([sys.executable, os.path.join(HERE, 'part_input.py'), '--app', app, '--fault', n]); b = re.findall(r'(?m)^FAIL (\S+)', o); return n, any(x.endswith(part_faults.FAULTS[n][1]) for x in b), b
    import part_files
    def fil(n): b = re.findall(r'(?m)^FAIL (\S+)', sub([sys.executable, os.path.join(HERE, 'part_files.py'), '--app', app, '--fault', n])); return n, part_files.FAULTS[n][0] in b, b
    with cf.ThreadPoolExecutor(3) as ex: more = list(ex.map(srv, names)) + list(ex.map(fil, part_files.FAULTS)) + list(ex.map(inp, part_faults.FAULTS))
    for n, ok, b in more: print(('caught  ' if ok else 'MISSED  ') + n + '   red: ' + ' '.join(b)); bad = bad or not ok
    print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
def part(n):
    if n == 'page': o = lab.edge(lab.page(app, lab.text('tests.js')), wait=390)
    elif n == 'server': o = sub(PHP)
    elif n == 'files': o = sub([sys.executable, os.path.join(HERE, 'part_files.py'), '--app', app])
    elif n == 'foxpage': o = sub([sys.executable, os.path.join(HERE, 'part_fox.py'), '--app', app])
    else: o = sub([sys.executable, os.path.join(HERE, 'part_input.py'), '--app', app, n])
    good = len(re.findall(r'(?m)^(?:PASS|ok)\s', o)) - (2 if n == 'server' else 0); red = re.findall(r'(?m)^(?:FAIL|BUG)\s+.*$', o) + re.findall(r'(?m)^.*(?:JS ERROR|UNHANDLED|TIMED OUT|NO OUTPUT|Traceback|RESULT: RED \().*$', o)
    if good + len(red) < FLOOR[n]: red.append('%s: %d checks, not %d: %s' % (n, good + len(red), FLOOR[n], o.strip()[-300:]))
    return n, good, red
P = [n for n in FLOOR if not only or n in only.split(',')]
with cf.ThreadPoolExecutor(3) as ex: got = list(ex.map(part, P))
for n, good, red in got:
    print('%-8s %d green%s' % (n, good, ', %d RED' % len(red) if red else ''))
    for x in red: print('   ' + x[:400])
F = sum(len(r) for _, _, r in got); print('TOTAL pass=%d fail=%d' % (sum(g for _, g, _ in got), F)); print('RESULT: ' + ('GREEN' if got and not F else 'RED')); sys.exit(0 if got and not F else 1)
