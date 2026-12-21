# Each mutant breaks one rule of the file store; the jfiles suite must go RED on every one.
#   py -3 mutants.py [--app <app dir>] [name ...]      (no --app: live). Each mutant's copy goes in a temp folder, removed after.
import os, shutil, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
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
]
only = args
src = open(os.path.join(SRC, 'manage_journal.php'), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
res = []
for name, old, new in M:
    if only and name not in only: continue
    c = src.count(old)
    if c != 1: res.append((name, 'ANCHOR %d' % c)); print(name, 'ANCHOR', c, flush=True); continue
    d = tempfile.mkdtemp(prefix='pnbjfmut-')
    open(os.path.join(d, 'manage_journal.php'), 'wb').write(src.replace(old, new).encode('utf-8', 'surrogateescape'))
    for f in ('journal_export.php', 'purge_report_data.php', 'purge_report_cli.php', 'restore_server_report.php', 'files_purge_job.php', 'penumbra_maintenance.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php'): shutil.copy(os.path.join(SRC, f), d)   # (jfdel) the suite loads the job and its registry too; (jftext) the reader, its job, the accent table
    t0 = time.time()
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', os.path.join(HERE, 'test_jfiles.php'), d],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    out = p.stdout.strip().splitlines()
    fails = [l.split()[1] for l in out if l.startswith('FAIL ')]
    verdict = 'KILLED' if (out and out[-1] == 'RESULT: RED') else 'SURVIVED'
    res.append((name, verdict)); print('%-24s %-8s %3ds  %s' % (name, verdict, time.time() - t0, ' '.join(fails[:6])), flush=True)
    shutil.rmtree(d, ignore_errors=True)
print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
