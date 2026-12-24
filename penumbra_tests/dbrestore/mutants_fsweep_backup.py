# fsweep (2026-12-23): each mutant undoes one fix in the restore's own rules (a set with a table that is not whole, the last
# line and the exit code, the rehearsal), and test_dbrestore.php (its 1d and 8b) must go RED on every one. The journal's
# files: bigfile/mutants_fsweep_backup.py.
#   py -3 mutants_fsweep_backup.py [--app <app dir>] [--lanes N] [--anchors] [name ...]      Each mutant's copy goes in a temp
#   folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args: i = args.index('--app'); SRC = os.path.abspath(args[i + 1]); del args[i:i + 2]
LANES = 2
if '--lanes' in args: i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
only = args
SUITE = 'test_dbrestore.php'

RL = 'db_restore_lib.php'; R = 'db_restore_job.php'; C = 'db_backup.php'
M = [
 ('one-table-stops-a-report', R, "catch (Throwable $e) { db_restore_say('  ' . substr($n, 9) . ': NOT in this run: ' . db_restore_why($e)); $bad[] = substr($n, 9); unset($todo[$n]); continue; }", "catch (Throwable $e) { throw $e; }"),
 ('reports-stop-a-report', R, "                $r = null; $like1 = 'PENUMBRA_REPORTS';", "                throw $e; $like1 = 'PENUMBRA_REPORTS';"),
 ('look-says-nothing-to-do', R, "($work ? '. The same command with --apply does it' : ($bad || $stuck ? '' : ', and there is nothing to put back'))", "($work ? '. The same command with --apply does it' : ', and there is nothing to put back')"),
 ('look-ends-with-0', R, "            return array($bad || $stuck || $odd ? 1 : 0, '', array());", "            return array($bad ? 1 : 0, '', array());"),
 ('new-column-stops-a-look', R, "        if ($c['need'] && $p['insert']) $p['stop'][] =", "        if ($c['need']) $p['stop'][] ="),
 ('rehearsal-passes-over', R, "        foreach ($not as $n) $bad[] = substr($n, 9)", "        foreach (array() as $n) $bad[] = substr($n, 9)"),
 ('history-stops', R, "catch (Throwable $e) { $bad++; db_restore_say(sprintf('  %-16s FAILED: ', $s['name']) . db_restore_why($e)); continue; }", "catch (Throwable $e) { throw $e; }"),
 ('history-ends-with-0', R, "return db_restore_history($sets, $o) ? 1 : 0;", "return db_restore_history($sets, $o) ? 0 : 0;"),
 ('stopped-is-work', RL, "return $p['gone'] || (!$p['stop'] && ($p['insert'] || $p['update']));", "return $p['gone'] || $p['insert'] || $p['update'];"),
 ('number-of-ours-not-taken', RL, "($forward === true ? 'LIMIT VALUE' : (int)$forward)", "'LIMIT VALUE'"),
 ('unreadable-is-empty', RL, "    if ($v === false) return \"\\0not readable\";\n", ""),
 ('files-by-their-bytes', RL, "    list($sha, $len) = db_backup_value_sha($v);\n    return db_backup_blob_ref($sha, $len);", "    return $v;"),
 ('copy-without-files-unsaid', C, "with the folder files beside it", "as it is"),
]

FILES = ['db_backup_lib.php', 'db_backup_job.php', 'db_backup.php', 'db_restore_lib.php', 'db_restore_job.php', 'db_restore.php', 'penumbra_maintenance.php',
         'penumbra_home.php', 'db_connection.php', 'README.md']

def read(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def run_suite(d):
    tmp = os.path.join(d, 'tmp'); os.mkdir(tmp)
    env = dict(os.environ, TEMP=tmp, TMP=tmp)
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'date.timezone=America/New_York',
                        os.path.join(HERE, SUITE), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=env)
    out = p.stdout.strip().splitlines()
    return out, [l.split('FAIL', 1)[1].split(':')[0].strip()[:24] for l in out if re.match(r'\s*FAIL\b', l) and not l.startswith('FAIL:')]

def one(m):
    name, fn, old, new = m
    if fn:
        s = read(fn); c = s.count(old)
        if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbbkmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        if fn: open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time(); out, fails = run_suite(d); last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: a check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ', '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + ' '.join(out[-6:])[:300]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    bad = [(m[0], read(m[1]).count(m[2])) for m in M if read(m[1]).count(m[2]) != 1]
    for b in bad: print('%-30s ANCHOR %d' % b, flush=True)
    if '--anchors' in only: print('anchors: %d of %d bad' % (len(bad), len(M))); sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    c = one(('control', '', '', ''))
    print('%-30s %-9s %4.0f s  %s' % c, flush=True)
    if c[1] != 'SURVIVED': print('the suite is not green without a break: nothing is judged'); sys.exit(2)
    n = 0
    with ThreadPoolExecutor(LANES) as ex:
        for r in ex.map(one, todo):
            n += r[1] == 'KILLED'; print('%-30s %-9s %4.0f s  %s' % r, flush=True)
    print('killed %d of %d' % (n, len(todo)))
    sys.exit(0 if n == len(todo) else 1)
