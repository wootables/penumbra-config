# Each mutant breaks one rule of the file store; the jfiles suite must go RED on every one.
# (nocopy, 2026-12-22) The second copy of a file on its note: off, and what still reads or takes off one from before.
#   py -3 mutants.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live). Each mutant's copy goes in a temp folder, removed after.
#   A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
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
M = [
 ('guard-mark', "AND f.DELETED_AT IS NULL AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL j WHERE j.ATTACH_FILE_ID = f.ID)\");", "AND f.DELETED_AT IS NULL\");"),
 ('insert-commits', "    $bd->free(); oci_free_statement($st);\n    $fid = (int)$fid;", "    $bd->free(); oci_free_statement($st); oci_commit($oci);\n    $fid = (int)$fid;"),
 ('private-kept', "        if (!empty($k['private'])) {\n            // (2026-12-19, jfdoc) its earlier versions first", "        if (empty($k['private'])) {\n            // (2026-12-19, jfdoc) its earlier versions first"),
 ('no-fallback', "                $damaged = true;\n                continue;", "                $damaged = true;\n                break;"),
 ('wipe-no-purge', "                $filesGone = journalFilesPurgeReport($oci, $rid);", "                $filesGone = 0;"),
 ('move-no-sha', "if ($noteSha !== '' && !hash_equals($noteSha, $res['sha'])) throw new Exception('it does not match its SHA-256 (damaged): left where it is');", ""),
 ('sweep-any-report', '        . " WHERE f.REPORT_ID = :rid AND f.OWNER_KIND IN (\'note\', \'" . JOURNAL_FILES_VERSION_KIND . "\') AND f.DELETED_AT IS NULL"', '        . " WHERE (f.REPORT_ID = :rid OR 1 = 1) AND f.OWNER_KIND IN (\'note\', \'" . JOURNAL_FILES_VERSION_KIND . "\') AND f.DELETED_AT IS NULL"'),
 ('takeback-keeps-file', "                        if ($attach_file_id) {\n                            try {", "                        if (false) {\n                            try {"),
 ('release-no-verify', "                if (!journalFileVerify($oci, $fid, $want, $noteSha)) throw", "                if (false) throw"),
 ('delete-autocommit', "        $ok = $filesOn ? oci_execute($stmt, OCI_NO_AUTO_COMMIT) : oci_execute($stmt);\n        if (!$ok) {\n            $e = oci_error($stmt);\n            oci_free_statement($stmt);\n            if ($filesOn) @oci_rollback($oci);\n            error_log('[PENUMBRA JOURNAL] Delete failed",
                       "        $ok = oci_execute($stmt);\n        if (!$ok) {\n            $e = oci_error($stmt);\n            oci_free_statement($stmt);\n            if ($filesOn) @oci_rollback($oci);\n            error_log('[PENUMBRA JOURNAL] Delete failed"),
 ('no-note-copy', "                    $cp = journalFileNoteCopy($fr, $isRoot ? null : $note_id, $isRoot ? ($replies ? 'thread' : 'note') : 'reply');", "                    $cp = null;"),
 ('sweep-no-later', "\n        . \" AND NOT EXISTS (SELECT 1 FROM PENUMBRA_FILES c JOIN PENUMBRA_JOURNAL j ON j.ATTACH_FILE_ID = c.ID WHERE c.VERSION_OF = NVL(f.VERSION_OF, f.ID))\",", ","),
 ('sweep-no-root', "\n        . \" AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL j WHERE j.ATTACH_FILE_ID = NVL(f.VERSION_OF, f.ID))\"", ""),
 ('move-no-lock-check', "                    if ($res === null) throw new Exception('it changed since: moved, deleted, or its file went to another note');", "                    if ($res === null) $res = array('ok' => true, 'got' => 0, 'sha' => '', 'bytes' => '');"),
 ('verify-no-budget', "if ($chk > 0 && ($vBytes >= 536870912 || microtime(true) - $t0 > 20)) { $cut = true; break; }", ""),
 ('move-keeps-old-pointer', "(journalFilesReady() ? ', ATTACH_FILE_ID = NULL' : '')", "''"),
 # (nocopy) one copy of a file: none on its note once added, restored, given a new version; one from before
 ('copy-switch-on', "define('JOURNAL_FILES_KEEP_NOTE_COPY', false);", "define('JOURNAL_FILES_KEEP_NOTE_COPY', true);"),
 ('copy-add-always', "(JOURNAL_FILES_KEEP_NOTE_COPY && empty($attach['big'])) ? array('ATTACH_DATA' => $attach['bytes']) : null);", "empty($attach['big']) ? array('ATTACH_DATA' => $attach['bytes']) : null);"),
 ('copy-restore-always', "    if (JOURNAL_FILES_KEEP_NOTE_COPY) {\n        journalOciRun($oci, \"UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA =", "    if (true) {\n        journalOciRun($oci, \"UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA ="),
 ('copy-version-always', "$noteCopy = JOURNAL_FILES_KEEP_NOTE_COPY && empty($attach['big']);", "$noteCopy = empty($attach['big']);"),
 ('copy-version-old-left', ": \" ATTACH_DATA = NULL\")", ": \" ATTACH_DATA = ATTACH_DATA\")"),
 ('copy-moved-left', "ATTACH_SIZE = NULL, ATTACH_DATA = NULL\" .", "ATTACH_SIZE = NULL, ATTACH_DATA = ATTACH_DATA\" ."),
 ('copy-none-read', "            if ($lobv === null && !$src['store'] && $fileId > 0) { oci_free_statement($stmt); continue; }   // the note keeps no copy of its own\n", ""),
 ('release-while-on', "        if (JOURNAL_FILES_KEEP_NOTE_COPY) {\n            echo json_encode(array('status' => 'error', 'message' => 'New files still keep", "        if (false) {\n            echo json_encode(array('status' => 'error', 'message' => 'New files still keep"),
 ('release-by-get', "if (!$isAdmin || ($action !== 'files_status' && $_SERVER['REQUEST_METHOD'] !== 'POST')) {", "if (!$isAdmin) {"),
 ('release-any-note', "              WHERE ATTACH_FILE_ID IS NOT NULL AND ATTACH_DATA IS NOT NULL ORDER BY ID FETCH FIRST", "              WHERE ATTACH_DATA IS NOT NULL ORDER BY ID FETCH FIRST"),
 ('release-left-all', "$l = queryViaOci8(\"SELECT COUNT(*) AS N FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID IS NOT NULL AND ATTACH_DATA IS NOT NULL\");", "$l = queryViaOci8(\"SELECT COUNT(*) AS N FROM PENUMBRA_JOURNAL WHERE ATTACH_DATA IS NOT NULL\");"),
 ('verify-marked-ok', "\"SELECT FILE_DATA FROM PENUMBRA_FILES WHERE ID = :fid AND DELETED_AT IS NULL\"", "\"SELECT FILE_DATA FROM PENUMBRA_FILES WHERE ID = :fid\""),
]
only = args
src = open(os.path.join(SRC, 'manage_journal.php'), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
FILES = ('journal_export.php', 'purge_report_data.php', 'purge_report_cli.php', 'restore_server_report.php', 'files_purge_job.php', 'penumbra_maintenance.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')


def run_suite(d):
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', os.path.join(HERE, 'test_jfiles.php'), d],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]


def one(m):
    name, old, new = m
    c = src.count(old)
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbjfmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, 'manage_journal.php'), 'wb').write(src.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + last[:160]))
    finally:
        shutil.rmtree(d, ignore_errors=True)


if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    todo = [m for m in M if not only or m[0] in only]
    d = tempfile.mkdtemp(prefix='pnbjfctl-')
    try:
        for f in FILES + ('manage_journal.php',): shutil.copy(os.path.join(SRC, f), d)
        out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-24s %-8s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
