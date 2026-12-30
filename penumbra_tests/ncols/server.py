# =============================================================================
# SEVERAL NOTES COLUMNS (ncols, 2026-12-28): the server's half, without a browser.
#   py -3 server.py --dir <the app>                 every part (about 30 s)
#   ... --old <the app before>                      also: a report with the ONE Notes column every report had gives the same answers on both
#   ... --mutants [a,b]                             planted breaks: each must turn a check red
# The parts: resolver (what a run knows of the columns), resolver2 (the question whether NOTE_COL is there), server_cols (manage_journal.php's own
# actions), send (searches, scheduled outputs, snippets), outs (cards, templates, the API), restore (an older version of a report, the tables' restore).
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); SUITES = os.path.dirname(HERE); sys.path.insert(0, HERE)
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import mutants
ARG = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv and sys.argv.index(n) + 1 < len(sys.argv) and not sys.argv[sys.argv.index(n) + 1].startswith('--') else d
APP = os.path.abspath(ARG('--dir', r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra')); OLD, VERBOSE = ARG('--old'), '--verbose' in sys.argv
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
PLAIN = [os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'extension_dir=' + (PHPDIR + r'\ext').replace('\\', '/'), '-d', 'extension=mbstring', '-d', 'extension=zip']
SQL = [os.path.join(PHPDIR, 'php.exe'), '-n', '-c', os.path.join(SUITES, 'dbrestore', 'sqlite.ini'), '-d', 'extension=mbstring', '-d', 'extension=zip']
def php(kind, name, *args, env=None):
    r = subprocess.run((SQL if kind == 'sql' else PLAIN) + [os.path.join(HERE, name)] + [str(a) for a in args], capture_output=True, timeout=300, env=dict(os.environ, **(env or {})))
    return r.returncode, r.stdout.decode('utf-8', 'replace'), r.stderr.decode('utf-8', 'replace')
def mirror(app, to):   # the app's PHP with a database connection of the test's own (send.php, outs.php)
    r = subprocess.run([sys.executable, os.path.join(SUITES, 'ntsweep', 'mkmir.py'), app, to], capture_output=True, timeout=300)
    if r.returncode: raise SystemExit('no mirror of ' + app + ': ' + r.stderr.decode('utf-8', 'replace')[-400:])
    return to
PARTS = {'resolver': lambda a, m, t: php('', 'resolver.php', a, 'cols'), 'resolver2-no': lambda a, m, t: php('', 'resolver2.php', a, 'no'), 'resolver2-err': lambda a, m, t: php('', 'resolver2.php', a, 'err'),
         'resolver2-errno': lambda a, m, t: php('', 'resolver2.php', a, 'errno'), 'server_cols': lambda a, m, t: php('sql', 'server_cols.php', a, env={'NT_OUT': t}), 'send': lambda a, m, t: php('', 'send.php', m, a, 'cols'),
         'outs': lambda a, m, t: php('', 'outs.php', m, a), 'restore': lambda a, m, t: php('sql', 'restore.php', a, env={'NT_OUT': t})}
def part(name, app, mir, tmp):
    """[(check, passed, the line)]; a part that did not come to its end is a red check of its own"""
    t = os.path.join(tmp, 'o_%s_%d' % (name, time.time_ns())); os.makedirs(t); rc, out, err = PARTS[name](app, mir, t.replace('\\', '/')); r = []
    for l in out.splitlines():
        m = re.match(r'\s*(ok|PASS|BUG|FAIL)\s+(\S.*)$', l)
        if m and not re.match(r'\d+\s+FAIL\b|:', m.group(2)): r.append((m.group(2).split('   ')[0].strip(), m.group(1) in ('ok', 'PASS'), l.strip()))
    if rc or not re.search(r'\b(GREEN|RED)\b', out[-60:]): r.append(('%s-ends' % name, False, 'exit %s: %s' % (rc, (out[-300:] + err[-300:]).strip())))
    return r
def with_fault(app, tmp, name):
    """a copy of the app's PHP with one thing broken"""
    rel, old, new = mutants.SRV[name][:3]; to = os.path.join(tmp, 'app_' + name); shutil.copytree(app, to, ignore=lambda d, fs: [f for f in fs if (os.path.isdir(os.path.join(d, f)) and not (os.path.samefile(d, app) and f == 'plugins')) or not (f.endswith('.php') or os.path.isdir(os.path.join(d, f)))])
    mutants.plant(os.path.join(to, rel), old, new, name); return to
def main():
    tmp = tempfile.mkdtemp(prefix='pnb_nc_'); t0 = time.time(); ok = bad = 0
    try:
        with ThreadPoolExecutor(4) as ex:
            if '--mutants' in sys.argv:
                names = [x for x in (ARG('--mutants') or '').split(',') if x] or list(mutants.SRV)
                def one(m):
                    a = with_fault(APP, tmp, m); ps = mutants.SRV[m][3]; mi = mirror(a, os.path.join(tmp, 'mir_' + m)) if set(ps) & {'send', 'outs'} else None
                    red = [i for p in ps for i, good, l in part(p, a, mi, tmp) if not good]
                    for d in (a, mi):
                        if d: shutil.rmtree(d, ignore_errors=True)
                    return red
                for m, red in zip(names, ex.map(one, names)):
                    must = mutants.SRV[m][4]; good = bool(red) and all(any(r.startswith(x) for r in red) for x in must); ok += good; bad += not good
                    print('  %s  %-14s turns red: %s%s' % ('PASS' if good else 'FAIL', m, ', '.join(red[:9]) + (' and %d more' % (len(red) - 9) if len(red) > 9 else '') or '(nothing)', '' if good else '   (should have: %s)' % ', '.join(must)))
                print('SUMMARY planted breaks ok=%d bad=%d' % (ok, bad))
            else:
                mi = mirror(APP, os.path.join(tmp, 'mir'))
                for name, r in zip(PARTS, ex.map(lambda n: part(n, APP, mi, tmp), PARTS)):
                    n = sum(1 for x in r if x[1]); ok += n; bad += len(r) - n; print('  %-16s %3d pass, %d fail' % (name, n, len(r) - n))
                    for i, good, l in r:
                        if VERBOSE or not good: print('      ' + l[:900])
                if OLD:
                    mo = mirror(os.path.abspath(OLD), os.path.join(tmp, 'mir_old'))
                    two = {'resolver-same': (lambda a, m: php('', 'resolver.php', a, 'same')), 'send-one': (lambda a, m: php('', 'send.php', m, a, 'one'))}
                    for k, f in two.items():
                        (_, a, _), (_, b, _) = ex.map(lambda x: f(*x), ((os.path.abspath(OLD), mo), (APP, mi)))
                        cl = lambda s: re.sub(r'\d{4}-\d\d-\d\d \d\d:\d\d:\d\d', '<now>', s).splitlines(); a, b = cl(a), cl(b)
                        d = [(x, y) for x, y in zip(a, b) if x != y and mutants.MARK.sub('', x) != mutants.MARK.sub('', y)]; good = bool(a) and len(a) == len(b) and not d; ok += good; bad += not good
                        print('  %s  %-14s one Notes column: %d lines, %s' % ('PASS' if good else 'FAIL', k, len(a), 'the same on both' if good else '%d differ (of %d and %d): %s' % (len(d), len(a), len(b), str(d[:1])[:600])))
                print('TOTAL pass=%d fail=%d' % (ok, bad))
    finally: shutil.rmtree(tmp, ignore_errors=True)
    print('%.0f s' % (time.time() - t0)); print('RESULT: ' + ('RED' if bad or not ok else 'GREEN')); return 1 if bad or not ok else 0
if __name__ == '__main__': sys.exit(main())
