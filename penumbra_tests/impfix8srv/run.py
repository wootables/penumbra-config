# =============================================================================
# IMPFIX8SRV SUITE (2026-12-04) - the server half of impfix8 (imports: the runners-up of audit 3)
#
#   t_qual      penumbraImportQualifiers + the auto-quote of a QUOTED name: a."STATUS" (another table's column) keeps
#               its case next to a mixed-case import; i."STATUS", a WITH entry's or a derived table's alias take it
#   t_lanes     numbers by their exact text in the JSON lane and in a text column of the literal lane; SQL Server's
#               NULLs typed by their column (never N'...'); Oracle byte-identical
#   t_snap      penumbraImportRowsFromSnapshotRows: UPPER CASE names, COLUMN, _2 / _3; penumbraCreateImport: a copy
#               over an import keeps that import's names
#   t_append    pnbImportNumText; pnbImportAppendRows reads 1,500 / $1,500.00 / (250) as numbers and names the number
#               columns text went into; the append and duplicate answers
#   t_stale     query.php's lookup by name for a stale import ID: placeholders and binds match, per caller
#   t_stale_sql ...the recorded statements run in SQLite: which import each caller gets (stage and live)
#
# Each test lifts the functions / blocks it needs from the app by tokenizer and runs them over stubs (no database,
# no web server). The "live:" checks read the code from BEFORE impfix8, extracted from git (--base, default
# 903b026) into %TEMP%: they prove each check tells the old behavior from the new.
#
#   py -3 run.py [--app DIR] [--base REV] [--only t_qual,t_snap]
# Writes nothing to the webroot; git is only read (git show).
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
GIT_DIR = '//oitras.oit.ncsu.edu/d$/Utilities/penumbra_git'
TESTS = ['t_qual', 't_lanes', 't_snap', 't_append', 't_stale', 't_stale_sql']
BASE_FILES = ['shared_logic.php', 'db_connection.php', 'query.php', 'manage_imports.php']

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
app = opt('--app', APP)
rev = opt('--base', '903b026')
only = [t for t in opt('--only', ','.join(TESTS)).split(',') if t]

base = tempfile.mkdtemp(prefix='pnb_i8s_')
try:
    for f in BASE_FILES:
        r = subprocess.run(['git', '--git-dir=' + GIT_DIR, '--no-optional-locks', 'show', rev + ':' + f],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if r.returncode != 0:
            sys.exit('git show %s:%s failed: %s' % (rev, f, r.stderr.decode('utf-8', 'replace').strip()))
        open(os.path.join(base, f), 'wb').write(r.stdout)
    print('APP under test: %s   (contrast: git %s, in %s)' % (app, rev, base), flush=True)
    env = dict(os.environ, PNB_APP=app, PNB_BASE=base, PNB_TMP=base, PYTHONIOENCODING='utf-8')
    tp = tf = 0
    reds = []
    for t in only:
        if os.path.exists(os.path.join(HERE, t + '.py')):
            cmd = ['py', '-3', '-I', os.path.join(HERE, t + '.py')]
        else:
            cmd = [PHP, '-n', os.path.join(HERE, t + '.php')]
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env, cwd=HERE)
        out = r.stdout.decode('utf-8', 'replace')
        m = re.search(r'PASS (\d+)\s+FAIL (\d+)', out)
        p, f = (int(m.group(1)), int(m.group(2))) if m else (0, 1)
        tp += p; tf += f
        bad = [l.strip() for l in out.splitlines() if l.lstrip().startswith('FAIL ') or 'NOT FOUND' in l or 'cut:' in l
               or 'Fatal error' in l or 'Parse error' in l or 'Warning:' in l or 'Traceback' in l]
        print('%-11s PASS %d   FAIL %d%s' % (t, p, f, '' if m else '   (no PASS/FAIL line: rc=%s)' % r.returncode), flush=True)
        for l in bad[:12]:
            print('    ' + l[:400], flush=True)
        if f or not m:
            reds.append(t)
            if '--verbose' in args or not m:
                print(out[-3000:], flush=True)
    print('TOTAL pass=%d fail=%d   failed: %s' % (tp, tf, ','.join(reds)), flush=True)
    print('RESULT: ' + ('GREEN' if not reds else 'RED'), flush=True)
    sys.exit(1 if reds else 0)
finally:
    shutil.rmtree(base, ignore_errors=True)
