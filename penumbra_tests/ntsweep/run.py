# =============================================================================
# THE JOURNAL SWEEP "ntsweep" (2026-12-23): Text, Lookup, pick list, date and toggle columns, the notes and shared notes,
# and what reads them - filters, groups, cards, dashboards, schedules, the restore of a version. TEXT_LOOKUP_SPEC.md section 18.
#
#   py -3 run.py                      everything, on the live webroot
#   py -3 run.py --dir D              a build laid out like the webroot
#   py -3 run.py --srv | --page       only the small parts | only the pages (headless Edge, one at a time)
#   py -3 run.py --only a,b           these parts (names below)      --list    their names
#   py -3 run.py --mutants            the server's fixes taken away one at a time: each must turn its test red (10 minutes)
#   py -3 mutants_page.py             the same for the page (150 of them, an hour; --only a,b)
#   py -3 mutants_page.py --list mutants_histkeys.py --probes p_histkeys.js     the same for the history cards by keyboard (12 minutes)
#   py -3 mut_jcols.py <build>       the same for the journal columns' filter menu and a date column's options (53 of them, 8 minutes)
#   py -3 pagerun_cards.py --probes p_underhead.js --mutants mutants_underhead.py          the same for the boxes the keyboard goes to (7 minutes)
#
# One part is one command that prints "ok ID" / "BUG ID" lines. A part with fewer checks than counts.json says is red too: a
# scenario that never ran is not green. Everything is written under %TEMP%\pnb_nt_* and removed; nothing to the webroot.
# =============================================================================
import json, os, re, shutil, subprocess, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.stdout.reconfigure(encoding='utf-8')
SHARE = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
sys.path.append(os.path.join(os.path.dirname(HERE), '_lib')); import pnbserve   # takes the working folder away, also when a run is stopped (_lib\README.md)
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
a = sys.argv[1:]
def opt(n, d=None):
    if n not in a: return d
    i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
D, only = os.path.abspath(opt('--dir', APP)), opt('--only')
PHPD = os.environ.get('PNB_PHP') or SHARE   # a folder with php.exe and ext\
PHP = [os.path.join(PHPD, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(PHPD, 'ext').replace('\\', '/'), '-d', 'extension=mbstring']
PY = [sys.executable]; W = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_nt_')); F = lambda n: os.path.join(HERE, n); d = D.replace('\\', '/')
if d.startswith('//') is False and D.startswith('\\\\'): d = D
app, mir = os.path.join(W, 'app').replace('\\', '/'), os.path.join(W, 'mir').replace('\\', '/')
SRV = {   # name: [the commands before it], its own command
    'restore words': ([], PHP + [F('t_restoretasks.php'), d]), 'versions': ([], PHP + [F('t_after.php'), d]), 'notes and files': ([], PHP + [F('t_srvnotes.php'), d]),
    'filters': ([], PHP + [F('t_filtersrv.php'), d]), 'a plain word': ([], PHP + [F('t_word.php'), d]), 'prompts': ([], PHP + [F('t_prompt.php'), d]), 'dashboards': ([], PHP + [F('t_dash.php'), d]),
    'schedules': ('mir', PHP + ['-d', 'extension=zip', F('t_sched.php'), mir, d]), 'mail and Excel': ('mir', PHP + ['-d', 'extension=zip', F('t_late.php'), mir, d]), 'mail content': ('mir', PHP + ['-d', 'extension=zip', F('t_mailsum.php'), mir, d]),
    'groups': ('app', PHP + [F('t_group.php'), app]), 'typed words': ('app', PHP + [F('t_words.php'), app]), 'skip conditions': ('app', PHP + [F('t_gone.php'), app]),
    'dashboards on the page': ([], PY + [F('t_dashjs.py'), d]), 'filter texts': ([], PY + [F('t_filterpage.py'), '--dir', d]), 'filter counts': ([], PY + [F('t_counts.py'), '--dir', d]),
    'small ones': ([], PHP + [F('t_ints.php'), d]), 'who and when': ([], PHP + [F('t_whowhen.php'), d]), 'journal filters on the server': ([], PHP + [F('t_jfilter.php'), d]), 'date limits': ([], PHP + [F('t_dateopts.php'), d]), 'date options on the page': ([], PY + [F('t_dateopts.py'), d]), 'small ones on the page': ([], PY + [F('t_opts.py'), d]), 'order in the API': ('app', PHP + [F('t_apiorder.php'), app]),
    'late filters': ([], PHP + [F('t_late2.php'), d]), 'late filters on the page': ([], PY + [F('t_late2.py'), d]), 'random filters': ([], PY + [F('t_random.py'), d, '600']), 'random skip conditions': ([], PY + [F('t_skiprand.py'), d]), 'names and values on the page': ([], PY + [F('t_rev4.py'), d]), 'quotes in calls': ([], PY + [F('t_quote.py'), d]), 'rows of the filter builder': ([], PY + [F('t_rowkeep.py'), d])}
PAGE = {'fields': ('pagerun.py', ['p_fields.js']), 'filter bar': ('pagerun_filterpage.py', ['p_filterpage.js']), 'groups on the page': ('pagerun_group.py', ['p_group.js']), 'set aside on the page': ('pagerun_group.py', ['p_aside.js']),
        'cards': ('pagerun_cards.py', ['p_cards.js']), 'task form': ('pagerun_sched.py', ['p_sched.js']), 'notes on the page': ('pagerun.py', ['p_notecard.js']), 'history by keyboard': ('pagerun.py', ['p_histkeys.js']), 'clear of the headings': ('pagerun_cards.py', ['p_underhead.js']), 'marks on the page': ('pagerun_filtersrv.py', ['p_filtersrv.js']), "journal columns' filter": ('pagerun_group.py', ['p_jfilter.js'])}
PAGE = {k: v for k, v in PAGE.items() if all(os.path.isfile(F(x)) for x in [v[0]] + v[1])}
if '--list' in a: print('\n'.join(list(SRV) + list(PAGE))); pnbserve.end(W); sys.exit(0)
env = dict(os.environ, PYTHONIOENCODING='utf-8', NT_OUT=W.replace('\\', '/'), NT_PHP=PHPD.replace('\\', '/')); env.pop('__COMPAT_LAYER', None)   # (headless Edge starts and gives nothing with it)
if '--mutants' in a: r = subprocess.call(PY + [F('mut_server.py'), D] + ([only] if only else []), env=env); pnbserve.end(W); sys.exit(r)
try: FLOOR = json.load(open(F('counts.json'), encoding='utf-8'))
except OSError: FLOOR = {}
names = [n for n in list(SRV if '--page' not in a else []) + list(PAGE if '--srv' not in a else []) if not only or n in only.split(',')]
bad, seen, lock, made = [], {}, threading.Lock(), {}
def run(c, t): 
    p = subprocess.Popen(c, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, cwd=HERE)
    try: o, e = p.communicate(timeout=t); return (o + e).decode('utf-8', 'replace'), p.returncode
    except subprocess.TimeoutExpired:   # ended with all it started: only the first was, and the rest went on (and held the pipe, so this waited for them)
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(p.pid)], capture_output=True); o, e = p.communicate(); return ((o or b'') + b'\nTIMED OUT').decode('utf-8', 'replace'), 'timeout'
def part(n):
    t0 = time.time()
    if n in SRV: out, rc = run(SRV[n][1], 900)
    else:
        p, js = PAGE[n]; out, rc = run(PY + [F(p), '--dir', D, '--probes', F(js[0])], 2700)
    ok = [x for x in re.findall(r'(?m)^\s*(?:ok|PASS)\b[ :]+(.*)$', out)]; red = re.findall(r'(?m)^\s*(?:BUG|FAIL|BAD)\b[ :]+(.*)$', out); few = len(ok) + len(red) < FLOOR.get(n, 1)
    with lock:
        seen[n] = len(ok) + len(red)
        for x in red: print('FAIL %s: %s' % (n, x[:300]))
        if few or (rc not in (0, 1) and not red) or (rc == 1 and not red): print('FAIL %s: %d checks ran, %d are there (exit %s): %s' % (n, len(ok) + len(red), FLOOR.get(n, 1), rc, out[-400:].strip().replace('\n', ' | '))); red = red or ['x']
        print('%-20s %s  %d checks, %.0fs' % (n, 'RED  ' if red or few else 'green', len(ok) + len(red), time.time() - t0), flush=True)
        if red or few: bad.append(n)
try:
    if any(n in SRV and SRV[n][0] == 'app' for n in names): run(PY + [F('mkapp.py'), D, app], 300)
    if any(n in SRV and SRV[n][0] == 'mir' for n in names): run(PY + [F('mkmir.py'), d, mir], 300)
    todo = [n for n in names if n in SRV]
    def work():
        while True:
            with lock:
                if not todo: return
                n = todo.pop(0)
            part(n)
    ts = [threading.Thread(target=work) for _ in range(3)]; [t.start() for t in ts]; [t.join() for t in ts]
    for n in names:
        if n in PAGE: part(n)
finally: pnbserve.end(W)
if '--counts' in a and not bad: json.dump(dict(FLOOR, **seen), open(F('counts.json'), 'w', encoding='utf-8'), indent=1, sort_keys=True); print('counts.json written')
print('%d parts, %d checks%s' % (len(names), sum(seen.values()), '; red: ' + ', '.join(bad) if bad else ''))
print('RESULT: ' + ('RED' if bad or not names else 'GREEN')); sys.exit(1 if bad or not names else 0)
