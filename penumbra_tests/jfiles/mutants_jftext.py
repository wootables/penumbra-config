# jftext (2026-12-19): each mutant breaks one rule of search inside files - the Files tab's files_text_read and
# files_search (manage_journal.php), the reader's taking, keeping and finding (penumbra_filetext.php), files_text_reset,
# the list's word, the status counts, a new file asking for the job, and the files_text job (files_text_job.php) - and
# test_jfiles.php must go RED on every one. The page's mutants are in mutants_jftext_client.py.
#   py -3 mutants_jftext.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live). Each mutant's copy goes in a
#   temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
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
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
MJ, FT, TJ = 'manage_journal.php', 'penumbra_filetext.php', 'files_text_job.php'
M = [
 # a new file asks for the job (not while it is paused); the check for the four columns
 ('upload-no-ask', MJ, "if ($attach_file_id) journalFilesTextRequest();", "if (false) journalFilesTextRequest();"),
 ('version-no-ask', MJ, "        journalFilesTextRequest();   // (2026-12-19, jftext) the new version's words read within minutes\n", ""),
 ('move-no-ask', MJ, "if ($moved) journalFilesTextRequest();", "if (false) journalFilesTextRequest();"),
 ('ask-while-paused', MJ, "        if (penumbra_maintenance_flag_on(penumbra_maintenance_control_path('files_text', 'paused', $dir))) return false;\n", ""),
 ('ready-no-store', MJ, "        if (!journalHasAttachColumn() || !journalFilesReady()) return $has = false;\n", ""),
 # the three actions: POST, set up, the report and its journal
 ('text-not-post', MJ, "    if ($action === 'files_text_read' || $action === 'files_search' || $action === 'files_text_reset') {\n        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {",
                       "    if ($action === 'files_text_read' || $action === 'files_search' || $action === 'files_text_reset') {\n        if (false) {"),
 ('text-off-unchecked', MJ, "        if (!journalFilesTextReady()) {\n            echo json_encode(array('status' => 'error', 'code' => 'off',", "        if (false) {\n            echo json_encode(array('status' => 'error', 'code' => 'off',"),
 ('text-journal-off', MJ, "            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n            exit;\n        }\n        $rid = (int)$report['ID'];\n        $vis = journalFilesVisibleIds(",
                          "            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n        }\n        $rid = (int)$report['ID'];\n        $vis = journalFilesVisibleIds("),
 # files_text_read
 ('page-reads-unseen', MJ, "if (is_scalar($f) && (int)$f > 0 && isset($vis[(int)$f]) && count($ask) < 500)", "if (is_scalar($f) && (int)$f > 0 && count($ask) < 500)"),
 ('page-partial', MJ, "'partial' => false));", "'partial' => true));"),
 ('page-file-time', MJ, "min(JOURNAL_FILES_TEXT_FILE_SECS, $rem - 1)", "max(JOURNAL_FILES_TEXT_FILE_SECS, $rem - 1)"),
 ('page-no-time-left', MJ, "                if ($rem < 3) { $left[] = $fid; continue; }\n", ""),
 ('page-later-no-ask', MJ, "            if ($later) journalFilesTextRequest();   // the job gives those longer\n", ""),
 # files_search
 ('find-more-gt', MJ, "'more' => count($hits) > JOURNAL_FILES_SEARCH_MAX)", "'more' => count($hits) >= JOURNAL_FILES_SEARCH_MAX)"),
 ('find-states-unseen', MJ, "        $st = $vis ? array_intersect_key(pnbft_db_states($rid), $vis) : array();\n", "        $st = pnbft_db_states($rid);\n"),
 # files_text_reset
 ('reset-anyone', MJ, "        if ($action === 'files_text_reset') {\n            if (!$isAdmin) {", "        if ($action === 'files_text_reset') {\n            if (false) {"),
 ('reset-any-state', MJ, "if (is_string($s) && in_array($s, array('ok', 'cut', 'none', 'locked', 'failed', 'skip', 'later'), true)) $want[$s] = true;", "if (is_string($s)) $want[$s] = true;"),
 ('reset-reading', MJ, " AND TEXT_STATE IS NOT NULL AND TEXT_STATE NOT LIKE 'reading %'\";", " AND TEXT_STATE IS NOT NULL\";"),
 ('reset-deleted', MJ, "$w = \"OWNER_KIND = 'note' AND DELETED_AT IS NULL AND TEXT_STATE IS NOT NULL", "$w = \"OWNER_KIND = 'note' AND TEXT_STATE IS NOT NULL"),
 ('reset-dry-writes', MJ, "            if (!empty($data['dry'])) {\n                $c = queryViaOci8(\"SELECT COUNT(*) AS N FROM PENUMBRA_FILES WHERE $w\", $b);",
                          "            if (false) {\n                $c = queryViaOci8(\"SELECT COUNT(*) AS N FROM PENUMBRA_FILES WHERE $w\", $b);"),
 ('reset-no-audit', MJ, "                logPenumbraAudit(null, 'FILES_TEXT_RESET',", "                if (false) logPenumbraAudit(null, 'FILES_TEXT_RESET',"),
 ('reset-no-ask', MJ, "                    'Set ' . $done . ' journal file(s) to have their words read again');\n                journalFilesTextRequest();\n",
                      "                    'Set ' . $done . ' journal file(s) to have their words read again');\n"),
 # the list's word on each file; the status counts
 ('panel-all-files', MJ, "$st = $own ? array_intersect_key(pnbft_db_states($rid), $own) : array();", "$st = pnbft_db_states($rid);"),   # (fsweep) re-anchored
 ('panel-unasked', MJ, "if (is_array($rows) && journalFilesTextReady())", "if (journalFilesTextReady())"),
 ('status-deleted', MJ, " AS C FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL\"\n", " AS C FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note'\"\n"),
 ('status-off', MJ, "            if (journalFilesTextReady()) {\n                $tx = array('states' => array(), 'chars' => 0);", "            if (false) {\n                $tx = array('states' => array(), 'chars' => 0);"),
 # the reader: taking a file, keeping what was read
 ('take-deleted', FT, "return \"f.OWNER_KIND = 'note' AND f.DELETED_AT IS NULL AND (f.TEXT_STATE IS NULL\"", "return \"f.OWNER_KIND = 'note' AND (f.TEXT_STATE IS NULL\""),
 ('stale-at-once', FT, "define('PNBFT_STALE_MIN', 10);", "define('PNBFT_STALE_MIN', -1);"),
 ('third-death-lives', FT, "WHERE ID = :fid AND TEXT_STATE = 'reading 3' AND", "WHERE ID = :fid AND TEXT_STATE = 'reading 9' AND"),
 ('deaths-not-counted', FT, "CASE f.TEXT_STATE WHEN 'reading 1' THEN 'reading 2' WHEN 'reading 2' THEN 'reading 3'\"\n        . \" ELSE 'reading 1' END", "'reading 1'\"\n        . \""),
 ('keep-over-reset', FT, "    $where = \" WHERE ID = :fid AND TEXT_STATE LIKE 'reading %'\";", "    $where = \" WHERE ID = :fid\";"),
 ('enc-read', FT, "        elseif ($r[0]['ENC'] !== null && (string)$r[0]['ENC'] !== '') $state = 'skip';", "        elseif (false) $state = 'skip';"),
 ('pdf-page-start-lost', FT, r'''                if ($st['out'] !== '') { $t = $st['out']; $st['out'] = ''; $this->run->add($t . "\n\n"); }''' + "\n", ""),
 ('cut-past-limit', FT, "define('PNBFT_MAX_CHARS', 1000000);", "define('PNBFT_MAX_CHARS', 100000000);"),
 # the reader: finding
 ('find-unseen', FT, "        if (!isset($visible[$id])) continue;\n", ""),
# (not a mutant: the search's own DELETED_AT IS NULL - a deleted file is on no note the searcher can see, so $visible
# already leaves it out; the query's check is the second wall)
 ('find-oldest-first', FT, "ORDER BY x.ID DESC\";", "ORDER BY x.ID\";"),
 ('find-no-cap', FT, "$show = array_slice($all + $some, 0, max(0, (int)$n), true);", "$show = $all + $some;"),
 ('terms-seven', FT, "elseif (count($out) < 12) $out[$t] = true;", "elseif (count($out) < 7) $out[$t] = true;"),
 ('terms-one-letter', FT, "        if ($t === '' || isset($out[$t]) || isset($over[$t])) continue;", "        if (pnbft_len($t) < 2 || isset($out[$t]) || isset($over[$t])) continue;"),
 ('terms-punct-kept', FT, r"            $u = preg_replace('/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/u', '', $t);", "            $u = $t;"),
 ('terms-curly-phrase', FT, r"""    $q = str_replace(array("\u{201C}", "\u{201D}", "\u{201E}"), '"', $q);""" + "\n", ""),
 ('fold-accents-kept', FT, "    if (function_exists('penumbra_fold')) {\n        $f = penumbra_fold($c);", "    if (false) {\n        $f = penumbra_fold($c);"),
 ('fold-apostrophe-kept', FT, r'''"\u{2018}" => "'", "\u{2019}" => "'", ''', ""),
 ('snippet-no-marks', FT, "    foreach ($marks as $mk) { for ($i = $mk[0]; $i < $mk[1] && $i < $n; $i++) $on[$i] = true; }\n", ""),
 ('snippet-no-before', FT, "        if ($from > 0 || $before) {", "        if ($from > 0) {"),
 ('snippet-word-cut', FT, "    if ($from > 0 || $before) { while ($from < $first && ($from === 0 || $chars[$from - 1] !== ' ')) $from++; }", "    if ($from > 0) { while ($from < $first && $chars[$from - 1] !== ' ') $from++; }"),
 # the files_text job
 ('job-no-later', TJ, "$due = pnbft_db_due(null, true, 5000);", "$due = pnbft_db_due(null, false, 5000);"),
 ('job-takes-no-later', TJ, "'partial' => true, 'later' => true)", "'partial' => true, 'later' => false)"),
 ('job-not-partial', TJ, "'partial' => true, 'later' => true)", "'partial' => false, 'later' => true)"),
 ('job-no-budget', TJ, "if ($rem < 5 || ($begun && $rem < $fileSecs + 2)) { $stats['left_for_next_run']++; continue; }", "if (false) { $stats['left_for_next_run']++; continue; }"),
 ('job-asks-paused', TJ, "$again = !$paused && $stats['read'] > 0", "$again = $stats['read'] > 0"),
 ('job-asks-none-read', TJ, "$again = !$paused && $stats['read'] > 0", "$again = !$paused"),
 ('job-never-asks', TJ, "$again = !$paused && $stats['read'] > 0 && function_exists('penumbra_maintenance_flag_set') && penumbra_maintenance_flag_set('files_text', 'request', true, $stateDir);", "$again = false;"),
 ('job-identity-kept', TJ, "        $currentUserKey = $savedUser;\n        $isAdmin = $savedAdmin;\n", ""),
 ('job-no-audit', TJ, "($stats['read'] > 0 || $exit !== 0 || $opts['dry-run'])", "($exit !== 0 || $opts['dry-run'])"),
 ('job-audit-always', TJ, "($stats['read'] > 0 || $exit !== 0 || $opts['dry-run'])", "(true)"),
 ('job-no-ready-check', TJ, "            if (!pnbft_db_ready(true)) {", "            if (false) {"),
 ('job-file-error-ok', TJ, "                            files_text_log('  file #' . $fid . ' (report #' . $rid . '): ' . get_class($e) . ': ' . substr($e->getMessage(), 0, 200));\n                            $exit = 1;\n",
                          "                            files_text_log('  file #' . $fid . ' (report #' . $rid . '): ' . get_class($e) . ': ' . substr($e->getMessage(), 0, 200));\n"),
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
