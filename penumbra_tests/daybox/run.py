# DAYBOX (2026-12-25): every box a date is typed into, with real keys in a real browser: 1/15/2027 is the day that is taken, what is no date is refused at its box
# with the reason, a day can be picked in the browser's own calendar, and what the box is for (a filter, a chart, a letter, an end of a notice) gets that day.
#   py -3 run.py [--app APP_DIR] [--only core,strip,...] [--n 3] [--firefox]          against the live files by default
# The parts run beside each other (--n), each with a browser of its own; with --firefox they run in Firefox, one after the other. mutants.py: the planted faults.
import concurrent.futures as cf, os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PARTS = {'core': 'part_core.py', 'read': 'part_read.py', 'admin': 'part_admin.py', 'metrics': 'part_metrics.py', 'health': 'part_metrics.py', 'strip': 'part_report.py', 'gantt': 'part_report.py', 'audit': 'part_report.py',
         'console': 'part_report.py', 'calc': 'part_report.py', 'calcdlg': 'part_report.py', 'history': 'part_journal.py', 'attach': 'part_journal.py', 'dash': 'part_dash.py', 'forms': 'part_dash.py'}   # read has no Firefox of its own: it reads texts, no keys
def part(app, name, which='edge', wait=400):
    """One part in a process of its own: (green, checks, what it wrote)"""
    c = [sys.executable, os.path.join(HERE, PARTS[name]), app, which] + ([name] if name not in ('core', 'read', 'admin') else [])
    try: r = subprocess.run(c, capture_output=True, timeout=wait, stdin=subprocess.DEVNULL, env=dict(os.environ, PYTHONIOENCODING='utf-8')); o = (r.stdout + r.stderr).decode('utf-8', 'replace').replace('\r', '').strip(); rc = r.returncode
    except subprocess.TimeoutExpired as e: o, rc = ((e.stdout or b'') + (e.stderr or b'')).decode('utf-8', 'replace').replace('\r', '') + '\n  FAIL  %s: not done after %d s' % (name, wait), 1
    m = re.findall(r'^[\w, ]+: (\d+) good, (\d+) bad$', o, re.M)
    if not m: o += '\n  FAIL  %s: it did not get to its end' % name
    return rc == 0 and bool(m) and all(x[1] == '0' for x in m), sum(int(x[0]) + int(x[1]) for x in m), o
if __name__ == '__main__':
    sys.stdout.reconfigure(errors='replace')   # a console of an older code page gets a ? for what it lacks
    a = sys.argv[1:]; arg = lambda k, d: a[a.index(k) + 1] if k in a else d
    app = os.path.abspath(arg('--app', LIVE)); which = 'firefox' if '--firefox' in a else 'edge'; only = [x for x in arg('--only', '').split(',') if x]; t0 = time.time()
    if [x for x in only if x not in PARTS]: raise SystemExit('RESULT: RED (parts: %s)' % ', '.join(PARTS))
    todo = [x for x in PARTS if (not only or x in only) and not (which == 'firefox' and x == 'read')]; red, n = [], 0
    with cf.ThreadPoolExecutor(1 if which == 'firefox' else int(arg('--n', 3))) as ex:
        for name, (ok, k, out) in zip(todo, ex.map(lambda x: part(app, x, which), todo)):
            print(out if ok else out + '\n  FAIL  part ' + name, flush=True); n += k
            if not ok: red.append(name)
    print('%d checks in %d s' % (n, time.time() - t0)); print('RESULT: ' + ('RED: ' + ', '.join(red) if red else 'GREEN')); sys.exit(1 if red else 0)
