# jfpanel (2026-12-19): each mutant breaks one rule of the journal panel's Files list - its zip (files_zip), a file's
# history (file_history), the list's word on files - and test_jfiles.php must go RED on every one. The store's own
# mutants are in mutants.py, Deleted files' and holds' in mutants_jfdel.py.
#   py -3 mutants_jfpanel.py [--app <app dir>] [name ...]      (no --app: live). Each mutant's copy goes in a temp folder, removed after.
import os, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')   # (jftext) the reader, its job, the accent table
MJ = 'manage_journal.php'
GATES = ("        if (!journalCallerCanView($report, $currentUserKey, $user_ouc, $isAdmin)) {\n"
         "            $zipDenied('no_access', $zipAsked);\n"   # (fsweep) a refused zip is in the audit
         "            http_response_code(403);\n"
         "            echo json_encode(array('status' => 'error', 'message' => 'You do not have access to this report.'));\n"
         "            exit;\n"
         "        }\n"
         "        if (!journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)) {\n"
         "            $zipDenied('journal_off', $zipAsked);\n"
         "            http_response_code(403);\n"
         "            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n"
         "            exit;\n"
         "        }\n"
         "        if (!journalHasAttachColumn()) {\n"
         "            http_response_code(404);\n"
         "            echo json_encode(array('status' => 'error', 'code' => 'none', 'message' => 'This report\\'s journal has no files.'));\n")
M = [
 # the actions' gates
 ('zip-get-allowed', MJ, "        $isGet = ($action === 'file_history');\n        if (!$isGet && $_SERVER['REQUEST_METHOD'] !== 'POST') {",
                         "        $isGet = ($action === 'file_history');\n        if (false) {"),
 ('zip-no-view', MJ, GATES, GATES.replace("        if (!journalCallerCanView($report, $currentUserKey, $user_ouc, $isAdmin)) {", "        if (false) {")),
 ('zip-no-journal', MJ, GATES, GATES.replace("        if (!journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)) {", "        if (false) {")),
 ('hist-to-viewers', MJ, "            if (!$isAdmin && !$editor) {\n                http_response_code(403);\n                echo json_encode(array('status' => 'error', 'message' => 'Only administrators",
                         "            if (false) {\n                http_response_code(403);\n                echo json_encode(array('status' => 'error', 'message' => 'Only administrators"),
 ('hist-kept-private', MJ, "                if ($krt && $krt['see'] && !$krt['private']) {", "                if ($krt && $krt['see']) {"),
 ('hist-kept-no-see', MJ, "                if ($krt && $krt['see'] && !$krt['private']) {", "                if ($krt && !$krt['private']) {"),
 ('hist-note-no-file', MJ, "                    if ((int)$n['ID'] !== $nid || !$hasName($n)) continue;", "                    if ((int)$n['ID'] !== $nid) continue;"),
 ('hist-hold-to-all', MJ, "            if ($isAdmin && $fid > 0 && $filesOn) {", "            if ($fid > 0 && $filesOn) {"),
 ('hist-ids-kept', MJ, "                unset($events[$i]['id']);\n", ""),
 # the zip: which files
 ('zip-ids-lenient', MJ, "            if (!is_scalar($v) || !preg_match('/^[1-9][0-9]{0,17}$/D', (string)$v)) { $want = array(); break; }", "            if (!is_scalar($v)) continue;"),
 ('zip-too-many-off', MJ, "        if (count($want) > JOURNAL_FILES_ZIP_MAX_FILES) {", "        if (false) {"),
 ('zip-unsized-ok', MJ, "            if (!$n || !isset($n['ATTACH_SIZE']) || !is_numeric($n['ATTACH_SIZE']) || (int)$n['ATTACH_SIZE'] <= 0) { $gone++; if (!$n) $missing[] = $id; continue; }",
                        "            if (!$n) { $gone++; $missing[] = $id; continue; }"),   # (fsweep) re-anchored
 ('zip-gone-skipped', MJ, "        if ($gone || $newer) {\n            if ($missing) {", "        if (false) {\n            if ($missing) {"),   # (fsweep) re-anchored
 ('zip-too-big-off', MJ, "        if ($bytes > JOURNAL_FILES_ZIP_MAX_BYTES) {", "        if (false) {"),
 ('zip-index-name-free', MJ, "        $used = array('_index.csv' => true);", "        $used = array();"),
 ('zip-priv-uncounted', MJ, "            if (isset($privThreads[journalNoteThreadId($n)])) $priv++;\n", ""),
 ('zip-items-swapped', MJ, "            $items .= journalNoteFileId($n) . ':' . (int)$n['ID'] . ' ';", "            $items .= (int)$n['ID'] . ':' . journalNoteFileId($n) . ' ';"),
 ('zip-part-unchecked', MJ, " && (int)$pm[1] <= (int)$pm[2])\n", ")\n"),
 # the zip: its audit, length, headers, stop
 ('zip-no-audit', MJ, "        logPenumbraAudit($rid, 'JOURNAL_FILES_ZIP', null,", "        if (0) logPenumbraAudit($rid, 'JOURNAL_FILES_ZIP', null,"),
 ('zip-audit-names', MJ, "            'part' => $part ? $part[0] . '/' . $part[1] : null, 'items' => $items)),",
                         "            'part' => $part ? $part[0] . '/' . $part[1] : null, 'items' => $items, 'names' => array_map(function ($e) { return $e['name']; }, $entries))),"),
 ('zip-length-wrong', MJ, "        $zipBytes = (30 + 10 + strlen($csv)) + (46 + 10) + 22;", "        $zipBytes = (30 + 10 + strlen($csv)) + (46 + 10);"),
 ('zip-no-utf8-name', MJ, " . '\"; filename*=UTF-8\\'\\'' . rawurlencode($zipName));", " . '\"');"),
 ('zip-nosniff-off', MJ, "        header('X-Content-Type-Options: nosniff');\n        header('Content-Disposition: attachment; filename=\"' . str_replace(", "        header('Content-Disposition: attachment; filename=\"' . str_replace("),
 ('zip-cache-off', MJ, "        header('Cache-Control: private, no-store');\n        header('Pragma: no-cache');\n        $put", "        $put"),
 ('zip-no-stop-audit', MJ, "                logPenumbraAudit($rid, 'JOURNAL_FILES_ZIP_STOP', null,", "                if (0) logPenumbraAudit($rid, 'JOURNAL_FILES_ZIP_STOP', null,"),
 ('zip-damaged-skipped', MJ, "                    'A zip of journal files stopped at the file of journal note #' . $znid . ' (' . $f['err'] . ')');\n                exit;",
                             "                    'A zip of journal files stopped at the file of journal note #' . $znid . ' (' . $f['err'] . ')');\n                continue;"),
 # the zip's records and names
 ('zipname-no-dedupe', MJ, "    for ($i = 2; isset($used[mb_strtolower($try, 'UTF-8')]); $i++) {", "    for ($i = 2; false; $i++) {"),
 ('zipname-case', MJ, "    for ($i = 2; isset($used[mb_strtolower($try, 'UTF-8')]); $i++) {", "    for ($i = 2; isset($used[$try]); $i++) {"),
 ('zipname-device-ok', MJ, "    if (preg_match('/^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])$/iD', $base)) $base = '_' . $base;\n", ""),
 ('zipname-chars-ok', MJ, "    $n = rtrim(preg_replace('/[<>:\"|?*]/', '_', journalAttachCanonicalName(journalSafeFilename($name), $mime)), '. ');",
                          "    $n = rtrim(journalAttachCanonicalName(journalSafeFilename($name), $mime), '. ');"),
 ('utf8-flag-off', MJ, "    $flags = preg_match('/[\\x80-\\xFF]/', $name) ? 0x0800 : 0;\n    return pack('VvvvvvVVVvv'", "    $flags = 0;\n    return pack('VvvvvvVVVvv'"),
 ('crc-wrong', MJ, "hexdec($crc), $size, $size, strlen($name), 0) . $name;", "hexdec($crc) ^ 1, $size, $size, strlen($name), 0) . $name;"),
 ('dos-time-wrong', MJ, "    return array(($t[3] << 11) | ($t[4] << 5) | intdiv($t[5], 2),", "    return array(($t[3] << 11) | ($t[4] << 5) | $t[5],"),
 ('csv-formula-off', MJ, "    if ($s !== '' && strpbrk($s[0], \"=+-@\\t\\r\") !== false) $s = \"'\" . $s;\n", ""),
 ('csv-no-bom', MJ, "    return \"\\xEF\\xBB\\xBF\" . implode(\"\\r\\n\", $lines) . \"\\r\\n\";", "    return implode(\"\\r\\n\", $lines) . \"\\r\\n\";"),
 ('csv-private-off', MJ, "            isset($privThreads[journalNoteThreadId($n)]) ? 'Private thread' : '', $txt)));", "            '', $txt)));"),
 # the zip's reads
 ('read-no-sha', MJ, "        if ($wantSha !== '' && !hash_equals($wantSha, $res['sha'])) {\n            fclose($b);\n            error_log('[PENUMBRA JOURNAL] zip: '",
                     "        if (false) {\n            fclose($b);\n            error_log('[PENUMBRA JOURNAL] zip: '"),
 ('read-no-size', MJ, "        if ($res['ok'] && ($res['got'] === 0 || ($want !== null && $res['got'] !== $want))) {", "        if (false) {"),
 ('read-no-fallback', MJ, "    $srcs[] = array('sql' => \"SELECT ATTACH_DATA FROM PENUMBRA_JOURNAL WHERE ID = :zid\",", "    if ($fid <= 0) $srcs[] = array('sql' => \"SELECT ATTACH_DATA FROM PENUMBRA_JOURNAL WHERE ID = :zid\","),
 ('read-deleted-store', MJ, "\"SELECT FILE_DATA, SHA256 FROM PENUMBRA_FILES WHERE ID = :zid AND DELETED_AT IS NULL\"", "\"SELECT FILE_DATA, SHA256 FROM PENUMBRA_FILES WHERE ID = :zid\""),
 # who sees which notes' files
 ('visible-all', MJ, "        . \" FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid ORDER BY CREATED_AT DESC, ID DESC\", array(':rid' => (int)$reportId));\n    return journalVisibleNotes((array)$rows, $uid);",
                     "        . \" FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid ORDER BY CREATED_AT DESC, ID DESC\", array(':rid' => (int)$reportId));\n    return (array)$rows;"),
 ('privthreads-none', MJ, "    foreach ($rows as $n) { if (journalNoteIsPrivate($n)) $out[journalNoteThreadId($n)] = true; }\n", ""),
 # a file's history
 ('events-no-mine', MJ, "                if (!$mine($a)) continue;   // a needle met in a file's name\n", ""),
 ('events-restore-trust', MJ, "                if (!$ok) continue;\n                $e['kind'] = 'restored';", "                $e['kind'] = 'restored';"),
 ('events-no-note-zip-needle', MJ, "        $add('AFTER', ':' . $n . ' ');\n", ""),
 ('events-no-delete-needle', MJ, "        $add('BEFORE', '\"ID\":\"' . $n . '\"');", "        ;"),
 ('events-no-file-zip-needle', MJ, "        $add('AFTER', ' ' . $fid . ':');\n", ""),
 ('events-any-report', MJ, "\" FROM NC_REPORTING.PENUMBRA_AUDIT WHERE REPORT_ID = :rid\"", "\" FROM NC_REPORTING.PENUMBRA_AUDIT WHERE (REPORT_ID = :rid OR 1 = 1)\""),
 ('events-hold-any-file', MJ, "            if ($scope === 'file') { if (!isset($a['file_id']) || !in_array((int)$a['file_id'], $fids, true)) continue; }", "            if ($scope === 'file') { }"),
 ('events-report-hold-since', MJ, "            elseif ($scope === 'report') { if ($since !== '' && strcmp((string)$r['TS'], substr((string)$since, 0, 19)) < 0) continue; }",
                                  "            elseif ($scope === 'report') { }"),
 ('events-holds-to-all', MJ, "    if ($admin) {\n        $hb = array(", "    if (true) {\n        $hb = array("),
 ('events-partial-off', MJ, "    $partial = $raw > $max || $holdRaw > $max || count($ev) > $max;", "    $partial = false;"),
 # the list's word on files
 ('liveholds-report-as-own', MJ, "        $out[(int)$r['ID']] = $byReport ? 'r' : array(", "        $out[(int)$r['ID']] = false ? 'r' : array("),
 ('liveholds-deleted', MJ, " AND OWNER_KIND = 'note' AND DELETED_AT IS NULL AND HOLD_AT IS NOT NULL ORDER BY ID FETCH FIRST 5000 ROWS ONLY\"",
                           " AND OWNER_KIND = 'note' AND HOLD_AT IS NOT NULL ORDER BY ID FETCH FIRST 5000 ROWS ONLY\""),
 ('info-history-all', MJ, "'history' => (bool)($isAdmin || $editor));", "'history' => true);"),
 ('info-held-to-all', MJ, "            $out['held'] = utf8ize($lh);\n        }\n",
                          "        }\n        $out['held'] = utf8ize(journalFilesLiveHolds($rid, journalFilesReportHold($rid)));\n"),
 ('fileidsel-throws', MJ, "        return journalFilesReady() ? ', ATTACH_FILE_ID' : '';\n    } catch (Throwable $e) {\n        return '';\n    }",
                          "        return journalFilesReady() ? ', ATTACH_FILE_ID' : '';\n    } finally {\n    }"),
 ('list-no-fileid', MJ, "journalShaSel() . journalFileIdSel() : '';   // (jfpanel) its store row", "journalShaSel() : '';   // (jfpanel) its store row"),
]
only = args

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old)
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbjfpmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',
                            os.path.join(HERE, 'test_jfiles.php'), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
        out = p.stdout.strip().splitlines()
        fails = [l.split()[1] for l in out if l.startswith('FAIL ')]
        verdict = 'KILLED' if (out and out[-1] == 'RESULT: RED') else 'SURVIVED'
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

todo = [m for m in M if not only or m[0] in only]
res = []
with ThreadPoolExecutor(max_workers=4) as ex:
    for name, verdict, secs, fails in ex.map(one, todo):
        res.append((name, verdict)); print('%-28s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
