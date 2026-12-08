"""dumpwarn: what a scheduled table copy says about its rows. See README.md.

    py -3 run.py [--app FOLDER] [--mutants [PATTERN]] [-v]

FOLDER is an app folder (default: the live site, read only). No database is asked and nothing is sent. --mutants also breaks one
line at a time and expects the named checks to go red. Exit code 0 = green."""
import concurrent.futures
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
R = 'schedule_runner.php'
FILES = [R, 'shared_logic.php', 'db_connection.php', 'penumbra_email_shell.php']

# (what breaks, old text (once), new text, a pattern one failing check's name must match); all in schedule_runner.php
MUTANTS = [
    ('a table may lose three quarters unsaid', '$rows * 2 < $before', '$rows * 4 < $before', r'^say: 100 to 49 is said'),
    ('exactly half is said', '$rows * 2 < $before', '$rows * 2 <= $before', r'^say: 100 to 50 is not'),
    ('a small table is said too', '($before >= 20 && $rows * 2 < $before)', '($rows * 2 < $before)', r'^say: 19 to 3 is not'),
    ('a small table that is empty now is not said', '($rows === 0 || ($before >= 20 &&', '($rows < 0 || ($before >= 20 &&', r'^say: 5 to 0 is said'),
    ('an empty table that stays empty is said', 'if ($before > 0 && ($rows === 0', 'if (($rows === 0', r'^say: 0 to 0 is not'),
    ('a limit is said whatever the task is set to', '    if ($allRows) {\n        $got', '    if (true) {\n        $got', r'^limit: "Enforce row limit"'),
    ('a limit of one row is said', "($l['rows'] > 1 && ($got === $l['rows']", "($l['rows'] > 0 && ($got === $l['rows']", r'^limit: a limit of one row is not'),
    ('a limit that cut nothing is said', "$got === $l['rows'] ||", "$got <= $l['rows'] ||", r'^limit: fewer rows than it allows is not'),
    ('WITH TIES counts as the number', "($l['ties'] && $got > $l['rows'])", 'false', r'^limit: WITH TIES, some more'),
    ('only the first limit of two is looked at', "{ $hit = $l; break; }\n        }", "{ $hit = $l; }\n            break;\n        }", r'^limit: the second of two is said'),
    ('a limit anywhere in the SQL counts', '$mask = penumbraSqlTopLevelMask($sql);', '$mask = $sql;', r'^SQL: (inside a CTE|in a string)'),
    ('ROWNUM < n is n rows', "if (!empty($m['lt'])) $n--;", '', r'^SQL: ROWNUM < is one less'),
    ('TOP 100 PERCENT is a limit', 'if ($share && $n >= 100) continue;', '', r'^SQL: TOP 100 PERCENT'),
    ('the old table is not counted', '$dbdump_rows_before = $rb_row ? (int)$rb_row[0] : null;', '$dbdump_rows_before = null;', r'^100 to 30: the message'),
    ('the old table is counted once it is empty', "                if ($do_truncate_reload) {\n                    $effective_types = $previous_columns;",
     "                if ($do_truncate_reload) {\n                    $dbdump_rows_before = 0;\n                    $effective_types = $previous_columns;", r'^emptied and filled again: counted before'),
    ('a count that fails stops the copy', '} catch (Throwable $rbEx) {', '} catch (Throwable $rbEx) {\n throw $rbEx;', r'^a count that fails: the copy goes on'),
    ('the rows the query had count as the table\'s', '$verified_count !== null ? $verified_count : $insert_count, $dbdump_rows_before', '$row_count, $dbdump_rows_before', r'^rows that fail to go in'),
    ('the filtered rows are held against the limit', '$dbdump_streaming ? $row_count : $dbdump_query_rows);', '$row_count);', r'^a reached limit under a filter'),
    ('a streamed run counts its one-row look', '$dbdump_streaming ? $row_count : $dbdump_query_rows);', '$dbdump_query_rows);', r'^row by row: a reached limit'),
    ('every task counts as "all rows"', "&& $dbdump_row_override['mode'] === 'all';", ';', r'^a limit, and the task has its own'),
    ('a copy row by row says nothing in the log', "                    if ($rows_said['log'] !== '') log_scheduler($rows_said['log']);\n                    // (snapsweep4)", '                    // (snapsweep4)', r'^100 to 30: one line in the log'),
    ('a copy inside Oracle says nothing in the log', "                            if ($rows_said['log'] !== '') log_scheduler($rows_said['log']);\n                            log_penumbra", '                            log_penumbra', r'^inside Oracle: one line in the log'),
    ('a copy inside Oracle leaves the context as it was', "log_penumbra_scheduler_audit($conn, $numeric_report_id ? $numeric_report_id : $task['REPORT_ID'],\n                                'SCHEDULE_RUN_OK',",
     "unset($dbdump_audit['rows_shrunk']); log_penumbra_scheduler_audit($conn, $numeric_report_id ? $numeric_report_id : $task['REPORT_ID'],\n                                'SCHEDULE_RUN_OK',", r'^inside Oracle: the subject'),
    ('a reached limit changes the subject', "_sfe_get($rows_ctx, 'rows_shrunk', false) === true", 'true', r'^a reached limit: the subject stays'),
    ('the notice keeps its first sentence', "if (!$is_transient_test) { $intro = 'A scheduled data-source dump from your Penumbra report completed, but", "if (false) { $intro = 'A scheduled data-source dump from your Penumbra report completed, but", r'^100 to 30: nothing says it succeeded'),
    ('a draft\'s Test Run no longer says it was one', "if (!$is_transient_test) { $intro = 'A scheduled data-source dump from your Penumbra report completed, but", "if (true) { $intro = 'A scheduled data-source dump from your Penumbra report completed, but", r'^a Test Run of a draft: still says'),
    ('the band stays green', "$band_bg    = '#8a6d00';", '', r'^100 to 30: an amber band'),
    ('the box is not there', "if ($rows_warning !== '') { $html .=", "if (false) { $html .=", r'^(100 to 30: the first sentence|a reached limit: the box)'),
    ('the box is markup', "_sfe_h($rows_warning), '#8a6d00'", "$rows_warning, '#8a6d00'", r'^the box is text'),
    ('no "Rows before"', "if (isset($dd['rows_before'])) {", 'if (false) {', r'^30 to 30: the rows before'),
]


def test(app, work):
    """the checks of test.php on an app folder: [(name, ok, info)]"""
    out = os.path.join(work, 'out.json')
    p = subprocess.run([os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'extension_dir=' + PHPDIR.replace('\\', '/') + '/ext', '-d', 'extension=pdo_sqlite', '-d', 'extension=mbstring',
                        '-d', 'disable_functions=mail', os.path.join(HERE, 'test.php'), app, out], capture_output=True, timeout=300, cwd=work)   # cwd: cmd.exe (pnblift's php -l) complains in a network folder
    said = (p.stdout + p.stderr).decode('utf-8', 'replace').strip()
    try:
        with open(out, encoding='utf-8') as f:
            rows = [tuple(r) for r in json.load(f)]
    except Exception as e:
        return [('test.php ran', False, '%s: %s' % (e, said[:800]))]
    if said or not any(r[0] == 'the suite ran to its end' and r[1] for r in rows):
        rows.append(('test.php ran without a word', False, said[:800] or 'it stopped early'))
    return rows


def main(argv):
    app, verbose, mutants, only = LIVE, False, False, '.'
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--app':
            i += 1
            app = os.path.abspath(argv[i])
        elif a == '--mutants':
            mutants = True
            if i + 1 < len(argv) and not argv[i + 1].startswith('-'):
                i += 1
                only = argv[i]
        elif a == '-v':
            verbose = True
        else:
            sys.exit(__doc__)
        i += 1
    t0 = time.time()
    print('dumpwarn on', app)
    work = tempfile.mkdtemp(prefix='pnb_dumpwarn_')
    npass = nfail = 0
    try:
        for name, ok, info in test(app, work):
            npass, nfail = npass + bool(ok), nfail + (not ok)
            if not ok:
                print('FAIL %s :: %s' % (name, str(info)[:700]))
            elif verbose:
                print('ok   ' + name)
        print('checks: pass=%d fail=%d' % (npass, nfail))
        if mutants:
            with open(os.path.join(app, R), encoding='utf-8', newline='') as f:
                src = f.read()
            crlf = '\r\n' in src

            def one(k, mu):
                what, old, new, want = mu
                if crlf:
                    old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
                if src.count(old) != 1:
                    return 'the line is there %d times' % src.count(old)
                d = os.path.join(work, 'm%02d' % k)
                os.makedirs(d)
                for f in FILES[1:]:
                    shutil.copy(os.path.join(app, f), d)
                with open(os.path.join(d, R), 'w', encoding='utf-8', newline='') as f:
                    f.write(src.replace(old, new))
                red = [r[0] for r in test(d, d) if not r[1]]
                if any(re.search(want, n) for n in red):
                    return None
                return 'no check went red' if not red else 'other checks went red: ' + ' | '.join(red)[:300]

            todo = [mu for mu in MUTANTS if re.search(only, mu[0])]
            with concurrent.futures.ThreadPoolExecutor(4) as ex:
                for mu, why in zip(todo, ex.map(one, range(len(todo)), todo)):
                    npass, nfail = npass + (not why), nfail + bool(why)
                    if why:
                        print('FAIL mutant %s :: %s' % (mu[0], why))
                    elif verbose:
                        print('ok   mutant ' + mu[0])
            print('mutants: %d tried' % len(todo))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print('TOTAL pass=%d fail=%d (%.0f s)' % (npass, nfail, time.time() - t0))
    print('RESULT: ' + ('GREEN' if nfail == 0 else 'RED'))
    return 0 if nfail == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
