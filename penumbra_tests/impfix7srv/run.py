# =============================================================================
# IMPFIX7SRV SUITE (2026-12-04) - the server half of impfix7 (imports)
#
#   t_names    penumbraImportTagSpans / penumbraImportTagNames: the one reader of [IMPORT] tags (comments, literals,
#              q'..', "..", PROMPT and SUBQUERY tags passed over; name=X; is X)
#   t_refs     penumbraReportImportRefs: linked + owner's imports by the names the SQL reads, nothing for no live tag
#   t_resolve  resolveImportDataTags: a commented-out tag stays text; the auto-quote steps over -- /* */ q'..'
#   t_link     manage_imports.php action=link: the decision table (owner_has, kept, owner_name, not_yours, 403/404)
#   t_lfr      action=list_for_report: names= for editors, MINE for everyone, USER_ID for editors only
#   t_owner    set_report_owner.php: the old owner's imports linked when the report reads them by name
#   t_qed      query.php: the editor's run reads the server's pick; refs and folder pickup by live names only
#   t_perf     resolveImportDataTags on a big import: no slower, byte-identical before the comment
#
# Each test lifts the functions / blocks it needs from the app by tokenizer and runs them over stubs (no database,
# no web server). The "live:" checks read the code from BEFORE impfix7, extracted from git (--base, default
# bfddd75) into %TEMP%: they prove each check tells the old behavior from the new.
#
#   py -3 run.py [--app DIR] [--base REV] [--only t_names,t_link]
# Writes nothing to the webroot; git is only read (git show).
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
GIT_DIR = '//oitras.oit.ncsu.edu/d$/Utilities/penumbra_git'
TESTS = ['t_names', 't_refs', 't_resolve', 't_link', 't_lfr', 't_owner', 't_qed', 't_perf']
BASE_FILES = ['manage_imports.php', 'db_connection.php', 'shared_logic.php', 'query.php', 'set_report_owner.php']

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
app = opt('--app', APP)
rev = opt('--base', 'bfddd75')
only = [t for t in opt('--only', ','.join(TESTS)).split(',') if t]

base = tempfile.mkdtemp(prefix='pnb_i7s_')
try:
    for f in BASE_FILES:
        r = subprocess.run(['git', '--git-dir=' + GIT_DIR, '--no-optional-locks', 'show', rev + ':' + f],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if r.returncode != 0:
            sys.exit('git show %s:%s failed: %s' % (rev, f, r.stderr.decode('utf-8', 'replace').strip()))
        open(os.path.join(base, f), 'wb').write(r.stdout)
    print('APP under test: %s   (contrast: git %s, in %s)' % (app, rev, base), flush=True)
    env = dict(os.environ, PNB_APP=app, PNB_BASE=base)
    tp = tf = 0
    reds = []
    for t in only:
        r = subprocess.run([PHP, '-n', os.path.join(HERE, t + '.php')], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           stdin=subprocess.DEVNULL, env=env, cwd=HERE)
        out = r.stdout.decode('utf-8', 'replace')
        m = re.search(r'PASS (\d+)\s+FAIL (\d+)', out)
        p, f = (int(m.group(1)), int(m.group(2))) if m else (0, 1)
        tp += p; tf += f
        bad = [l.strip() for l in out.splitlines() if l.lstrip().startswith('FAIL ') or 'NOT FOUND' in l or 'cut:' in l
               or 'Fatal error' in l or 'Parse error' in l]
        print('%-10s PASS %d   FAIL %d%s' % (t, p, f, '' if m else '   (no PASS/FAIL line: rc=%s)' % r.returncode), flush=True)
        for l in bad[:12]:
            print('    ' + l[:300], flush=True)
        if f or not m:
            reds.append(t)
    print('TOTAL pass=%d fail=%d   failed: %s' % (tp, tf, ','.join(reds)), flush=True)
    print('RESULT: ' + ('GREEN' if not reds else 'RED'), flush=True)
    sys.exit(1 if reds else 0)
finally:
    shutil.rmtree(base, ignore_errors=True)
