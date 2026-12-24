# jfdel (2026-12-19): each mutant breaks one rule of Deleted files, holds or the files_purge job; test_jfiles.php must go RED
# on every one. The jfiles mutants (the store itself) are in mutants.py.
#   py -3 mutants_jfdel.py [--app <app dir>] [name ...]      (no --app: live). Each mutant's copy goes in a temp folder, removed after.
import os, shutil, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')   # (jftext) the reader, its job, the accent table
MJ, JOB, CLI = 'manage_journal.php', 'files_purge_job.php', 'purge_report_cli.php'
M = [
 ('restore-no-lock-check', MJ, "                    if (!$still) {", "                    if (false) {"),
 ('restore-no-undelete', MJ, """                    $n = journalOciRun($oci, "UPDATE PENUMBRA_FILES SET DELETED_AT = NULL, DELETED_BY = NULL, NOTE_COPY = NULL WHERE ID = :fid AND DELETED_AT IS NOT NULL",
                        array(':fid' => $fidv));""", "                    $n = 1;"),
 ('restore-any-id', MJ, "$useId = ($oldId > 0 && $taken && (int)$taken[0]['N'] === 0) ? $oldId : null;", "$useId = $oldId;"),
 ('restore-into-private', MJ, "        if (journalNoteIsPrivate($r)) $priv = true;\n        if ((int)$r['ID'] === (int)$parentId) $root = $r;", "        if ((int)$r['ID'] === (int)$parentId) $root = $r;"),
 ('see-sql-open', MJ, "    if ($admin) return '';\n    $w = ", "    return '';\n    $w = "),
 ('see-sql-no-uploader', MJ, " OR LOWER(TRIM(CREATED_BY)) = :kv_u2\"\n", " OR :kv_u2 = '-'\"\n"),
 ('rights-private-download', MJ, "'download' => (bool)$admin && !$priv,", "'download' => (bool)$admin,"),
 ('rights-uploader-restores', MJ, "'restore' => (bool)($admin || $editor || $deleter),", "'restore' => (bool)($admin || $editor || $deleter || $own),"),
 ('out-private-name', MJ, "'name' => $priv ? null : (string)$r['FILE_NAME'],", "'name' => (string)$r['FILE_NAME'],"),
 ('out-hold-to-all', MJ, "    if ($admin && $held) {\n        $o['hold']", "    if ($held) {\n        $o['hold']"),
 ('hold-no-reason', MJ, "        if ($on && $reason === '') {", "        if (false) {"),
 ('hold-not-admin', MJ, "        if ($action === 'file_hold' && !$isAdmin) {", "        if (false) {"),
 ('hold-audit-report', MJ, "logPenumbraAudit(null, 'JOURNAL_FILE_HOLD'", "logPenumbraAudit(100, 'JOURNAL_FILE_HOLD'"),
 ('hold-new-file-not-held', MJ, "                    journalFileHoldNew($ociF, $attach_file_id, $report_id);", ""),
 ('release-takes-own-holds', 'manage_journal.php', 'WHERE REPORT_ID = :rid AND OWNER_KIND = \'note\'"\n                    . " AND HOLD_AT = TO_TIMESTAMP(:h_at, \'YYYY-MM-DD HH24:MI:SS.FF6\') AND HOLD_BY = :h_by", array(\':rid\'', 'WHERE REPORT_ID = :rid AND OWNER_KIND = \'note\'"\n                    . " AND (HOLD_AT = TO_TIMESTAMP(:h_at, \'YYYY-MM-DD HH24:MI:SS.FF6\') OR HOLD_BY = :h_by OR 1 = 1)", array(\':rid\''),
 ('release-keeps-private', MJ, "                $privGone = journalFilesReleasedPrivate($oci, $rid);", "                $privGone = 0;"),
 ('file-release-of-report-hold', MJ, "        if (!$on && $hold && (string)$hold['HOLD_AT6'] === (string)$f['HOLD_AT6']", "        if (false && $hold && (string)$hold['HOLD_AT6'] === (string)$f['HOLD_AT6']"),
 ('delete-private-no-mark', MJ, "        $mark = !empty($k['private']) ? json_encode(", "        $mark = false ? json_encode("),
 ('copy-no-snapshot', MJ, "'ATTACH_SHA256', 'ROW_SNAPSHOT', 'RESOLVED') as $k) {", "'ATTACH_SHA256') as $k) {"),
 ('kept-download-any', MJ, "                if (!$krt['download']) $why = $keptPriv ? 'private' : 'kept';", ""),
 ('kept-source-live', MJ, """"SELECT FILE_DATA, SHA256 FROM PENUMBRA_FILES WHERE ID = :nid AND OWNER_KIND = 'note' AND DELETED_AT IS NOT NULL\"""", """"SELECT FILE_DATA, SHA256 FROM PENUMBRA_FILES WHERE ID = :nid AND OWNER_KIND = 'note' AND DELETED_AT IS NULL\""""),
 ('wipe-no-private-mark', MJ, "                foreach ($privHeld as $phf => $phn) {", "                foreach (array() as $phf => $phn) {"),
 ('takeback-no-mark', MJ, "$currentUserKey, json_encode(array('private' => 1, 'ID' => null, 'deleted_as' => 'reply')));", "$currentUserKey, null);"),
 ('cap-ignored', MJ, "            if ($cntR && (int)$cntR[0]['CNT'] + count($group) > $cap) {", "            if (false) {"),
 ('group-alone', MJ, "    $key = journalKeptGroupKey($tc);\n", "    $key = null;\n"),
 ('job-no-hold-check', JOB, '\n            . " AND f.HOLD_AT IS NULL AND (f.RETAIN_UNTIL', '\n            . " AND (f.RETAIN_UNTIL'),
 ('job-no-retain', JOB, "f.RETAIN_UNTIL < TO_DATE(:today, 'YYYY-MM-DD'))", "f.RETAIN_UNTIL < TO_DATE(:today, 'YYYY-MM-DD') OR 1 = 1)"),
 ('job-no-pointer', JOB, '\n            . " AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL j WHERE j.ATTACH_FILE_ID = f.ID)"', ''),
 ('job-no-version', 'files_purge_job.php', '\n            . " AND NOT EXISTS (SELECT 1 FROM PENUMBRA_FILES v WHERE v.DELETED_AT IS NULL AND (v.ID = NVL(f.VERSION_OF, f.ID) OR v.VERSION_OF = NVL(f.VERSION_OF, f.ID)))"', ''),
 ('job-no-guard', JOB, "if ($over && !$past) {", "if (false) {"),
 ('job-dry-deletes', JOB, "} elseif ($opts['dry-run']) {", "} elseif (false) {"),
 ('job-one-day', JOB, "        $days = files_purge_keep_days();", "        $days = 1;"),
 ('job-any-kind', 'files_purge_job.php', '"f.OWNER_KIND IN (\'note\', \'note_version\') AND f.DELETED_AT IS NOT NULL', '"f.DELETED_AT IS NOT NULL'),
 ('cli-no-keep', CLI, "    return $table === 'PENUMBRA_FILES' ? ' AND HOLD_AT IS NULL AND (RETAIN_UNTIL IS NULL OR RETAIN_UNTIL < TRUNC(SYSDATE))' : '';", "    return '';"),   # (jfkeep) its keep period too
]
if __name__ == '__main__':
    only = args
    res = []
    for name, fn, old, new in M:
        if only and name not in only: continue
        s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
        c = s.count(old)
        if c != 1: res.append((name, 'ANCHOR %d' % c)); print(name, 'ANCHOR', c, flush=True); continue
        d = tempfile.mkdtemp(prefix='pnbjfdmut-')
        try:
            for f in FILES: shutil.copy(os.path.join(SRC, f), d)
            open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
            t0 = time.time()
            p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', os.path.join(HERE, 'test_jfiles.php'), d],
                               capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
            out = p.stdout.strip().splitlines()
            fails = [l.split()[1] for l in out if l.startswith('FAIL ')]
            verdict = 'KILLED' if (out and out[-1] == 'RESULT: RED') else 'SURVIVED'
            res.append((name, verdict)); print('%-28s %-8s %3ds  %s' % (name, verdict, time.time() - t0, ' '.join(fails[:6])), flush=True)
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
