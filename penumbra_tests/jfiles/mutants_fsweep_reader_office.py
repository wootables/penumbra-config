# fsweep (2026-12-23): the search's, the store reading's and the files_text job's fixes undone one at a time - test_jfiles.php
# must go RED on each. As mutants_jftext.py: each breakage on a copy of its own, a control run first.
#   py -3 mutants_fsweep_reader_office.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live)
import os, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
LANES = 4
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')   # (2026-12-25, faultfix) the last one: the unbroken copy was red without it
MJ, FT, TJ = 'manage_journal.php', 'penumbra_filetext.php', 'files_text_job.php'
M = [
 # a word of one letter: a whole word, in Oracle and in the line shown
 ('fs-find-letter-inside-words', FT, "        if ($edge[0] || $edge[1]) {   // a whole word:", "        if (false) {   // a whole word:"),
 ('fs-find-letter-starts-a-word', FT, ". ($edge[1] ? '([^[:alnum:]]|$)' : '');", ";"),
 ('fs-find-letter-ends-a-word', FT, "$w = ($edge[0] ? '(^|[^[:alnum:]])' : '') . ", "$w = "),
 ('fs-find-signs-as-pattern', FT, r"""preg_replace('/[.\\\\+*?()\[\]{}^$|]/', '\\\\$0', (string)$t)""", "(string)$t"),
 ('fs-find-pattern-any-length', FT, "            if (strlen($w) <= 512) {", "            if (true) {"),
 ('fs-line-marks-letters', FT, "            if ($edge[1] && ($cp + $tl < $n ? ", "            if (false && ($cp + $tl < $n ? "),
 # every file that has the words, however many
 ('fs-find-stops-at-the-limit', FT, "        $out[$id] = array('t' => $has);\n", "        if (count($out) >= $n) break;\n        $out[$id] = array('t' => $has);\n"),
 ('fs-find-lines-for-the-newest', FT, "        if (count($has) === count($terms)) $all[$id] = $r; elseif", "        if (count($some) < $n) $some[$id] = $r; elseif"),
 # an emoji where a line of text would start: the search answers all the same
 ('fs-find-refused-statement-stands', FT, "if (strpos($e->getMessage(), 'ORA-22831') === false) throw $e; return false;", "throw $e;"),
 ('fs-find-refused-loses-the-others', FT, "            foreach ($part as $id => $p) if (!$try(array($id => $p))) $try(array($id => $p + 1));\n", ""),
 ('fs-find-not-one-place-on', FT, "if (!$try(array($id => $p))) $try(array($id => $p + 1));", "$try(array($id => $p));"),
 ('fs-find-no-line-no-answer', FT, "        error_log('[PENUMBRA FILETEXT] a search: the lines of '", "        throw $e; error_log('[PENUMBRA FILETEXT] a search: the lines of '"),
 ('fs-emoji-kept', FT, "if (strpos($s, $c) !== false) $s = preg_replace(", "if (false) $s = preg_replace("),
 # the database's refusal is not the file's
 ('fs-refused-is-failed', FT, "        if ($res === null) throw $e;", "        if (false) throw $e;"),
 # the job: a file's whole time ahead, but for the run's first
 ('fs-job-last-seconds', TJ, "($begun && $rem < $fileSecs + 2)", "false"),
 ('fs-job-one-list-only', TJ, "if ($stats['left_for_next_run'] || count($due) >= 5000) {", "if ($stats['left_for_next_run']) {"),
 ('fs-job-never-the-first', TJ, "($begun && $rem < $fileSecs + 2)", "$rem < $fileSecs + 2"),
]
only = args

def run_suite(d):
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',
                        os.path.join(HERE, 'test_jfiles.php'), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old) if old else 0
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbjftextmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + last[:160]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    d = tempfile.mkdtemp(prefix='pnbjftextctl-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN', flush=True)
    todo = [m for m in M if not only or m[0] in only]
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-30s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
