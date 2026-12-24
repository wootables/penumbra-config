# fsweep (2026-12-23): each mutant undoes one fix in the nightly backup's rules (what may be removed, three tries, rows with a
# gap), and test_dbbackup.php (its 1i and 2o) must go RED on every one. The journal's files: bigfile/mutants_fsweep_backup.py.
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
SUITE = 'test_dbbackup.php'

L = 'db_backup_lib.php'; J = 'db_backup_job.php'
M = [
 ('false-as-empty', L, "        if ($v === false) throw new Exception($c['name'] . ' could not be read');\n", ""),
 ('failed-table-last-set-goes', L, "                if (!isset($new[$tn]) || !db_backup_table_done($new[$tn])) $hold($s['name'], $tn, true);\n", ""),
 ('table-not-whole-last-set-goes', L, "                $hold($s['name'], $tn, array_keys($got));\n", ""),
 ('one-set-for-a-table', L, "} elseif ($got = array_diff_key($need[$tn], $bad)) {", "} elseif (!$bad && ($got = $need[$tn])) {"),
 ('one-set-for-all-rows', L, "$need[$tn] = array_intersect_key($need[$tn], $bad);", "$need[$tn] = array();"),
 ('every-older-set-kept', L, "                $need[$tn] = array_intersect_key($need[$tn], $bad);\n", ""),
 ('row-without-key-forgotten', L, "$bad[(string)$u[0]] = true;", "if ($u[0] !== null) $bad[(string)$u[0]] = true;"),
 ('kept-for-words', L, "if (!db_backup_gap_words($name, $u[1])) $bad[(string)$u[0]] = true;", "$bad[(string)$u[0]] = true;"),
 ('no-manifest-removed', L, "        if ($st === 'no manifest') continue;\n", ""),
 ('manifest-first', J, "            if ($f === 'manifest.json') { $last = true; continue; }\n", ""),
 ('manifest-though-stuck', J, "if ($last && ($stuck || !@unlink(", "if ($last && (!@unlink("),
 ('cycles-are-tries', J, "$t['status'] = $t['failures'] >= 3 ? 'failed' : 'error';", "$t['status'] = $t['attempts'] >= 3 ? 'failed' : 'error';"),
 ('gap-given-as-whole', J, "                    $v = ($onBad !== null) ? call_user_func($onBad, $v, $header, array('gap' => $gap)) : null;\n                    if ($v === null) continue;\n", ""),
 ('gap-row-not-counted', J, "if ($want !== null && !call_user_func($want, $v, $header)) continue;", "if ($gap !== null && $onBad === null) { $rows--; continue; }\n                if ($want !== null && !call_user_func($want, $v, $header)) continue;"),
 ('want-not-asked', J, "if ($want !== null && !call_user_func($want, $v, $header)) continue;", ""),
 ('key-that-is-a-name', L, "if (count($num) !== $n) return $n . ' ' . $one . ($n === 1 ? '' : 's');", "if (count($num) !== $n) return $one . ' ' . implode(', ', $keys);"),
 ('all-the-numbers', L, "$s = array_slice($num, 0, $max);", "$s = $num;"),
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
