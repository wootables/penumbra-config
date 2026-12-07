# =============================================================================
# MSSQLCP SUITE (2026-12-05) - SQL Server text goes out in Windows-1252 (db_connection.php PenumbraMssqlPdo)
#
# pdo_odbc hands the ODBC driver statements and string binds through the ANSI calls, and the driver reads those bytes in
# Windows-1252 (measured on PINS 2026-12-05). The app's UTF-8 went over as two or three characters per accent, so
# Sponsor_Name = 'Areté Associates' never found Sponsor_TRK_Numb 62378, typed, bound or imported.
#
#   t_conv    the 1252 table (vs mbstring and iconv), one unit's conversion (vs a per-code-point oracle), the T-SQL lexer
#             (cases + 20,000 random statements vs a char-by-char oracle; the ASCII skeleton never changes), read-back
#   t_pdo     PenumbraMssqlPdo / PenumbraMssqlStmt over SQLite (it keeps the bytes it is sent): the match typed, bound,
#             through execute(array), bindParam and a VALUES row; names, error text, ASCII byte-identical, off switch, cost
#   t_read    query.php's cell reading (penumbraProcessOutputRow) byte by byte against base; every 1252 character's round
#             trip; get_autofill_values.php (one accent made the prompt's list EMPTY)
#   t_subq    [SUBQUERY] into a SQL Server query: a text column's NULL is CAST(NULL AS VARCHAR(4000)) (8117 / 8116);
#             (mssqlcp2) a column with no value at all takes its source's number type, so SUM(ISNULL(c, 0)) works again
#   t_diff    change analysis: a baseline's old C1 reading of a PINS cell compares equal to the 1252 reading
#   t_diffjs  the page's twin (main.js) in headless Edge, and the whole stage main.js parsed
#   t_src     the connection anchors; with --budget LAYER the diff budget of that build (every hunk, nothing else)
#
# Each test lifts the functions / classes it needs from the app by tokenizer (no web server, no real database). The
# "base:" checks read the code from BEFORE mssqlcp, extracted from git (--base, default 2f112b8) into %TEMP%: they prove
# each check tells the old behavior from the new. The "mssqlcp:" checks do the same for mssqlcp2 (2026-12-05), against
# the code from before it (--base2, default 0638ec8 = the mssqlcp commit).
#
#   py -3 run.py [--app DIR] [--base REV] [--base2 REV] [--only t_conv,t_pdo] [--budget mssqlcp|mssqlcp2]
# --app defaults to the live webroot; a stage folder needs only the files the build changes. --budget checks one build's
# diff against its base (mssqlcp: --base, mssqlcp2: --base2): a build-time check, since any later change to these files
# breaks it. Writes nothing to the webroot; git is only read (git show).
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile

sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # the tests print 丁 and é: a redirected run is cp1252 otherwise
HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EXT = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext'
GIT_DIR = '//oitras.oit.ncsu.edu/d$/Utilities/penumbra_git'
TESTS = ['t_conv', 't_pdo', 't_read', 't_subq', 't_diff', 't_diffjs', 't_src']
BASE_FILES = ['db_connection.php', 'shared_logic.php', 'get_autofill_values.php', 'schedule_runner.php', 'js/main.js']

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
app = opt('--app', APP)
rev = opt('--base', '2f112b8')
rev2 = opt('--base2', '0638ec8')
budget = opt('--budget', '')
only = [t for t in opt('--only', ','.join(TESTS)).split(',') if t]

base = tempfile.mkdtemp(prefix='pnb_mcp_')
base2 = tempfile.mkdtemp(prefix='pnb_mcp2_')
try:
    for rv, into in ((rev, base), (rev2, base2)):
        for f in BASE_FILES:
            r = subprocess.run(['git', '--git-dir=' + GIT_DIR, '--no-optional-locks', 'show', rv + ':' + f],
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if r.returncode != 0:
                sys.exit('git show %s:%s failed: %s' % (rv, f, r.stderr.decode('utf-8', 'replace').strip()))
            os.makedirs(os.path.dirname(os.path.join(into, f)), exist_ok=True)
            open(os.path.join(into, f), 'wb').write(r.stdout)
    print('APP under test: %s   (contrast: git %s, in %s; mssqlcp2 contrast: git %s)' % (app, rev, base, rev2), flush=True)
    env = dict(os.environ, PNB_APP=app, PNB_BASE=base, PNB_BASE2=base2, PNB_TMP=base, PNB_BUDGET=budget,
               PYTHONIOENCODING='utf-8')
    tp = tf = 0
    reds = []
    for t in only:
        if os.path.exists(os.path.join(HERE, t + '.py')):
            cmd = ['py', '-3', '-I', os.path.join(HERE, t + '.py')]
        else:
            cmd = [PHP, '-n', '-d', 'extension_dir=' + EXT, '-d', 'extension=pdo_sqlite', '-d', 'extension=mbstring',
                   '-d', 'memory_limit=1024M', os.path.join(HERE, t + '.php')]
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env, cwd=HERE)
        out = r.stdout.decode('utf-8', 'replace')
        m = re.search(r'PASS (\d+)\s+FAIL (\d+)', out)
        p, f = (int(m.group(1)), int(m.group(2))) if m else (0, 1)
        tp += p; tf += f
        bad = [l.strip() for l in out.splitlines() if l.lstrip().startswith('FAIL ') or 'NOT FOUND' in l
               or 'Fatal error' in l or 'Parse error' in l or 'Warning:' in l or 'Traceback' in l]
        print('%-9s PASS %d   FAIL %d%s' % (t, p, f, '' if m else '   (no PASS/FAIL line: rc=%s)' % r.returncode), flush=True)
        for l in bad[:12]:
            print('    ' + l[:600], flush=True)
        if '--verbose' in args:
            print(out, flush=True)
        if f or not m:
            reds.append(t)
            if not m:
                print(out[-3000:], flush=True)
    print('TOTAL pass=%d fail=%d   failed: %s' % (tp, tf, ','.join(reds)), flush=True)
    print('RESULT: ' + ('GREEN' if not reds else 'RED'), flush=True)
    sys.exit(1 if reds else 0)
finally:
    shutil.rmtree(base, ignore_errors=True)
    shutil.rmtree(base2, ignore_errors=True)
