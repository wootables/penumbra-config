# jfdoc (2026-12-19): each mutant breaks one rule of step 4 - a report's document types and who is told (files_settings),
# a file's details (file_details), its versions (file_version, &vid= downloads, holds, delete, restore and the purges
# taking a file's earlier versions with it), the list's word on them, and the expiry emails (files_expiry_job.php) -
# and test_jfiles.php must go RED on every one. The page's mutants are in mutants_jfdoc_client.py.
#   py -3 mutants_jfdoc.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live). Each mutant's copy goes in a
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
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')   # (jftext) the reader, its job, the accent table
MJ, JOB, EXP, PRD = 'manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'purge_report_data.php'
VK = '" . JOURNAL_FILES_VERSION_KIND . "'
RELEASE_BLOCK = (
    "            $vroot = journalFileRoot($f);\n"
    "            if ($on) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET HOLD_AT = (SELECT h.HOLD_AT FROM PENUMBRA_FILES h WHERE h.ID = :fid), HOLD_BY = :h_by, HOLD_REASON = :h_why\"\n"
    "                . \" WHERE v.REPORT_ID = :rid AND v.HOLD_AT IS NULL AND \" . journalFileVersionsWhere('v'),\n"
    "                array(':fid' => $fid, ':h_by' => (string)$currentUserKey, ':h_why' => $reason, ':rid' => $rid, ':vr_root' => $vroot, ':vr_root2' => $vroot));\n"
    "            else journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET \" . $hSet . \" WHERE v.REPORT_ID = :rid\"\n"
    "                . \" AND v.HOLD_AT = TO_TIMESTAMP(:h_at, 'YYYY-MM-DD HH24:MI:SS.FF6') AND v.HOLD_BY = :h_by AND \" . journalFileVersionsWhere('v'),\n"
    "                $hB + array(':rid' => $rid, ':h_at' => (string)$f['HOLD_AT6'], ':h_by' => (string)$f['HOLD_BY'], ':vr_root' => $vroot, ':vr_root2' => $vroot));\n")
PRIV_LINE = "            // (2026-12-23, fsweep) as the file is now: its note deleted a moment ago, a private thread's stayed in Deleted files, held by nothing\n            if (!$on) $privGone = journalFilesReleasedPrivate($oci, $rid, $fid);\n"
M = [
 # files_settings
 ('set-any-editor', MJ, "            if (!$mayEdit) {\n                http_response_code(403);", "            if (false) {\n                http_response_code(403);"),
 ('set-no-rev', MJ, "            if ($rev !== $set['rev']) { $changed(); exit; }", ""),
 ('set-lost-update', MJ, "AND SOURCE_REF = :orv\",", "AND (SOURCE_REF = :orv OR 1 = 1)\","),
 ('set-notify-to-all', MJ, "                if ($mayEdit) {\n                    $o['notify'] = $s['notify'];", "                if (true) {\n                    $o['notify'] = $s['notify'];"),
 ('set-months-unbounded', MJ, "&& (int)$mo >= 1 && (int)$mo <= 600) $mo = (int)$mo;", "&& (int)$mo >= 1) $mo = (int)$mo;"),
 ('set-dupes', MJ, "        if (isset($seen[$k])) { $errs[] =", "        if (false) { $errs[] ="),
 ('set-types-max', MJ, "    if (count($list) > JOURNAL_DOC_TYPES_MAX) $errs[] =", "    if (count($list) > JOURNAL_DOC_TYPES_MAX + 1) $errs[] ="),
 ('set-notify-max', MJ, "    if (count($notify) > JOURNAL_FILES_NOTIFY_MAX) {", "    if (count($notify) > JOURNAL_FILES_NOTIFY_MAX + 1) {"),
 ('set-bad-uid', MJ, "        if (!preg_match('/^[a-z0-9_.\\-]{2,30}$/D', $u)) { $errs[] =", "        if (false) { $errs[] ="),
 ('set-errs-ignored', MJ, "            if ($errs) {\n                http_response_code(400);", "            if (false) {\n                http_response_code(400);"),
 ('set-no-audit', MJ, "            logPenumbraAudit($rid, 'JOURNAL_FILE_SETTINGS',", "            if (false) logPenumbraAudit($rid, 'JOURNAL_FILE_SETTINGS',"),
 ('set-no-warn', MJ, "                    $o['warn'] = $warnFor($s['notify']);", "                    $o['warn'] = array();"),
 ('set-warn-encrypted', MJ, "                        elseif ($enc && !journalTargetHasPeek($report, $u)) $why = 'encrypted';\n", ""),
 # file_details
 ('det-anyone', MJ, "        if (!journalFileCanEdit($currentUserKey, $editor, $isAdmin, array($note['CREATED_BY'], $head['CREATED_BY'], $head['ROOT_BY']))) {", "        if (false) {"),
 ('det-no-first-uploader', MJ, "array($note['CREATED_BY'], $head['CREATED_BY'], $head['ROOT_BY'])", "array($note['CREATED_BY'], $head['CREATED_BY'])"),
 ('det-type-unlisted', MJ, "        if (!$type) { $field = 'doc_type'; $err = 'The document type \"'", "        if (false) { $field = 'doc_type'; $err = 'The document type \"'"),
 ('det-exp-before-date', MJ, "    if ($ex !== '' && $dd !== '' && strcmp($ex, $dd) < 0) {", "    if (false) {"),
 ('det-months-ignored', MJ, "        $ex = ($type && !empty($type['months'])) ? journalAddMonths(", "        $ex = false ? journalAddMonths("),
 ('det-own-type-dropped', MJ, "                $types[] = array('name' => (string)$head['DOC_TYPE'], 'group' => (string)$head['CATEGORY'], 'months' => null);\n", ""),
 ('det-unchanged-writes', MJ, "            if ($was === $now) {", "            if (false) {"),
 ('det-private-name', MJ, "        $what = $isPriv ? 'a private note\\'s file' : 'journal file \"' . (string)$head['FILE_NAME'] . '\"';",
                         "        $what = 'journal file \"' . (string)$head['FILE_NAME'] . '\"';"),
 ('months-last-day', MJ, "    return sprintf('%04d-%02d-%02d', $y, $mo, min((int)$m[3], $last));", "    return sprintf('%04d-%02d-%02d', $y, $mo, (int)$m[3]);"),
 # file_version
 ('ver-same-ok', MJ, "        if (hash_equals(strtolower((string)$head['SHA256']), $attach['sha256'])) {", "        if (false) {"),
 ('ver-max-off-by-one', MJ, "        if ($nv >= JOURNAL_FILE_VERSIONS_MAX) {", "        if ($nv > JOURNAL_FILE_VERSIONS_MAX) {"),
 ('ver-chain-to-old', MJ, "'SOURCE' => 'upload', 'VERSION_OF' => $root, 'VERSION_NO' => $vNo);", "'SOURCE' => 'upload', 'VERSION_OF' => $fid, 'VERSION_NO' => $vNo);"),
 ('ver-number-two', MJ, "        $vNo = max($vc ? (int)$vc[0]['MX'] : 0, (int)$head['VERSION_NO']) + 1;", "        $vNo = 2;"),
 ('ver-old-stays-note', MJ, "            $n = journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET OWNER_KIND = '" + VK + "' WHERE ID = :fid AND OWNER_KIND = 'note' AND DELETED_AT IS NULL\", array(':fid' => $fid));",
                           "            $n = 1;"),
 ('ver-type-dropped', MJ, "        if ($type) { $src['doc_type'] = $type['name']; $src['doc_group'] = $type['group']; }", ""),
 ('ver-hold-not-copied', MJ, "            journalOciRun($oci, \"UPDATE PENUMBRA_FILES n SET HOLD_AT = (SELECT h.HOLD_AT FROM PENUMBRA_FILES h WHERE h.ID = :old),\"",
                            "            if (false) journalOciRun($oci, \"UPDATE PENUMBRA_FILES n SET HOLD_AT = (SELECT h.HOLD_AT FROM PENUMBRA_FILES h WHERE h.ID = :old),\""),
 ('ver-private-name', MJ, "+ ($isPriv ? array('private' => 1) : array('name' => $attach['name'], 'was_name' => (string)$head['FILE_NAME']))",
                         "+ array('name' => $attach['name'], 'was_name' => (string)$head['FILE_NAME'])"),
 ('ver-upload-unchecked', MJ, "journalUploadCheck(isset($_FILES['attachment']) ? $_FILES['attachment'] : null, isset($_POST['file_name']) ? $_POST['file_name'] : null);\n        if (isset($up['error'])) {\n            http_response_code(isset($up['http']) ? (int)$up['http'] : 400);\n            echo json_encode(array('status' => 'error', 'code' => 'file',",
                             "journalUploadCheck(isset($_FILES['attachment']) ? $_FILES['attachment'] : null, isset($_POST['file_name']) ? $_POST['file_name'] : null);\n        if (false) {\n            http_response_code(isset($up['http']) ? (int)$up['http'] : 400);\n            echo json_encode(array('status' => 'error', 'code' => 'file',"),   # (jfbig) the line now also takes a file sent in pieces
 # an earlier version downloaded (&vid=)
 ('vid-any-file', MJ, " AND (v.ID = NVL(h.VERSION_OF, h.ID) OR v.VERSION_OF = NVL(h.VERSION_OF, h.ID))\" . ($csha", " AND (1 = 1 OR v.ID = NVL(h.VERSION_OF, h.ID) OR v.VERSION_OF = NVL(h.VERSION_OF, h.ID))\" . ($csha"),   # (fsweep) re-anchored
 ('vid-deleted-ok', MJ, "v.OWNER_KIND = '" + VK + "' AND v.DELETED_AT IS NULL\"\n                . \" AND (v.ID = NVL(h.VERSION_OF", "v.OWNER_KIND = '" + VK + "'\"\n                . \" AND (v.ID = NVL(h.VERSION_OF"),
 ('vid-audit-no-version', MJ, "        if (!empty($meta['VERSION_NO'])) $a['version'] = (int)$meta['VERSION_NO'];", ""),
 # the list's word on files
 ('meta-no-versions', MJ, "            $out[$hid]['vs'][] = array('id' => (int)$v['ID'],", "            if (false) $out[$hid]['vs'][] = array('id' => (int)$v['ID'],"),
 ('meta-no-at', MJ, "        if ((int)$h['VERSION_NO'] > 1) $o['at'] = (string)$h['CREATED_AT'];   // when this version was added\n", ""),
 ('meta-no-up1', MJ, "            if ((int)$v['ID'] === $root) $out[$hid]['up1'] = (string)$v['CREATED_BY'];", ""),
 ('list-no-types', MJ, "        $out['types'] = utf8ize($set['types']);\n", "        $out['types'] = array();\n"),
 ('list-notify-to-all', MJ, "        if ($isAdmin || $editor) { $out['settings']['notify'] = $set['notify'];", "        { $out['settings']['notify'] = $set['notify'];"),
 ('list-no-meta', MJ, "            'files'     => journalFilesPanelInfo($report, $currentUserKey, $isAdmin, $rows),", "            'files'     => journalFilesPanelInfo($report, $currentUserKey, $isAdmin),"),
 # (row_notes' doc_types is not here: this suite does not lift row_notes - the live page's row card proves it)
 ('deleted-private-type', MJ, "        'doc_type' => ($priv || !isset($r['DOC_TYPE']) || $r['DOC_TYPE'] === null) ? null : (string)$r['DOC_TYPE'],",
                             "        'doc_type' => (!isset($r['DOC_TYPE']) || $r['DOC_TYPE'] === null) ? null : (string)$r['DOC_TYPE'],"),
 ('zip-index-no-details', MJ, "        $csv = journalZipIndexCsv($entries, $privThreads, $filesOn ? journalFileMetaFor($rid, array_map('journalNoteFileId', $pick)) : array());",
                             "        $csv = journalZipIndexCsv($entries, $privThreads, array());"),
 ('hist-no-versions', MJ, "\" 'JOURNAL_FILE_VERSION', 'JOURNAL_FILE_DETAILS')\"", "\" 'JOURNAL_FILE_DETAILS')\""),
 ('hist-any-file', MJ, "                if (!$mine($a) && !(is_array($a) && isset($a['was_file_id']) && in_array((int)$a['was_file_id'], $fids, true))) continue;\n", ""),   # (fsweep) re-anchored
 ('status-versions-unchecked', MJ, "WHERE OWNER_KIND IN ('note', '" + VK + "') AND DELETED_AT IS NULL AND ID > :aft ORDER BY ID FETCH FIRST 200 ROWS ONLY\",",
                                  "WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL AND ID > :aft ORDER BY ID FETCH FIRST 200 ROWS ONLY\","),
 # add: a file's type and dates
 ('add-doc-unchecked', MJ, "            if ($dd === null) { $docNo($dErr, $dField, $dset['types']); exit; }\n",
                          "            if ($dd === null) $dd = array();\n"),
 ('add-doc-dropped', MJ, "'SOURCE' => 'upload') + $attachDoc, $attach['bytes']);", "'SOURCE' => 'upload'), $attach['bytes']);"),
 # a file's earlier versions share its fate
 ('sweep-no-versions', MJ, "        . \" WHERE f.REPORT_ID = :rid AND f.OWNER_KIND IN ('note', '" + VK + "') AND f.DELETED_AT IS NULL\"",
                          "        . \" WHERE f.REPORT_ID = :rid AND f.OWNER_KIND = 'note' AND f.DELETED_AT IS NULL\""),
 ('private-versions-kept', MJ, "            journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES v WHERE v.REPORT_ID = :rid AND v.HOLD_AT IS NULL AND \" . journalKeepSql('v') . \" AND v.OWNER_KIND = '" + VK + "'\"",   # (jfkeep)
                              "            if (false) journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES v WHERE v.REPORT_ID = :rid AND v.HOLD_AT IS NULL AND \" . journalKeepSql('v') . \" AND v.OWNER_KIND = '" + VK + "'\""),
 ('wipe-versions-kept', MJ, "    return journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES f WHERE f.REPORT_ID = :rid AND f.OWNER_KIND IN ('note', '" + VK + "') AND f.HOLD_AT IS NULL\"",
                           "    return journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES f WHERE f.REPORT_ID = :rid AND f.OWNER_KIND = 'note' AND f.HOLD_AT IS NULL\""),
 ('restore-no-versions', MJ, "                    journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET DELETED_AT = NULL, DELETED_BY = NULL WHERE v.REPORT_ID = :rid AND v.DELETED_AT IS NOT NULL AND \"",
                            "                    if (false) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET DELETED_AT = NULL, DELETED_BY = NULL WHERE v.REPORT_ID = :rid AND v.DELETED_AT IS NOT NULL AND \""),
 ('report-hold-no-versions', MJ, "                        . \" WHERE REPORT_ID = :rid AND OWNER_KIND = '" + VK + "' AND HOLD_AT IS NULL\",",
                                "                        . \" WHERE REPORT_ID = :rid AND OWNER_KIND = '" + VK + "' AND HOLD_AT IS NULL AND 1 = 0\","),
 ('report-release-keeps-versions', MJ, "                journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET HOLD_AT = NULL, HOLD_BY = NULL, HOLD_REASON = NULL WHERE REPORT_ID = :rid AND OWNER_KIND = '" + VK + "'\"",
                                      "                if (false) journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET HOLD_AT = NULL, HOLD_BY = NULL, HOLD_REASON = NULL WHERE REPORT_ID = :rid AND OWNER_KIND = '" + VK + "'\""),
 ('file-hold-no-versions', MJ, "            if ($on) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET HOLD_AT", "            if (false) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET HOLD_AT"),
 ('file-release-keeps-versions', MJ, "            else journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET \" . $hSet", "            elseif (false) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET \" . $hSet"),
 ('release-private-first', MJ, RELEASE_BLOCK + PRIV_LINE, PRIV_LINE + RELEASE_BLOCK),
 ('released-private-versions-kept', MJ, "        // (2026-12-19, jfdoc) and its earlier versions, but for a held one\n        if ($gone) {",
                                       "        // (2026-12-19, jfdoc) and its earlier versions, but for a held one\n        if (false) {"),
 ('job-versions-not-due', JOB, "        return \"f.OWNER_KIND IN ('note', 'note_version') AND f.DELETED_AT IS NOT NULL", "        return \"f.OWNER_KIND = 'note' AND f.DELETED_AT IS NOT NULL"),
 ('job-chain-old-rule', JOB, "(v.ID = NVL(f.VERSION_OF, f.ID) OR v.VERSION_OF = NVL(f.VERSION_OF, f.ID))", "(v.VERSION_OF = f.ID)"),
 ('prd-versions-kept', PRD, "f.REPORT_ID = :id AND f.OWNER_KIND IN ('note', 'note_version') AND f.HOLD_AT IS NULL\"", "f.REPORT_ID = :id AND f.OWNER_KIND = 'note' AND f.HOLD_AT IS NULL\""),
 # the expiry emails
 ('x-m30-wide', EXP, "        if ($d <= FILES_EXPIRY_WARN_DAYS) return", "        if ($d <= FILES_EXPIRY_WARN_DAYS + 1) return"),
 ('x-m0-late', EXP, "        if ($d <= 0) return ($d >= -FILES_EXPIRY_LATE_DAYS &&", "        if ($d <= 0) return ($d >= -FILES_EXPIRY_LATE_DAYS - 1 &&"),
 ('x-m0-twice', EXP, " && !($same && !empty($told['m0']))) ? 'm0' : '';", ") ? 'm0' : '';"),
 ('x-m30-after-m0', EXP, "($same && (!empty($told['m30']) || !empty($told['m0']))) ? '' : 'm30';", "($same && !empty($told['m30'])) ? '' : 'm30';"),
 ('x-new-date-untold', EXP, "        $same = is_array($told) && isset($told['e']) && $told['e'] === $exp;", "        $same = is_array($told) && isset($told['e']);"),
 ('x-access-any', EXP, "                if ($why === '' && !files_expiry_person_can($rep, $u, $p ? $p['ouc'] : '', $jf, $admins, $grants)) $why = 'no_access';\n", ""),
 ('x-encrypted-told', EXP, "        if (empty($jf['on']) || !empty($jf['enc'])) return false;", "        if (empty($jf['on'])) return false;"),
 ('x-journal-off-told', EXP, "        if (empty($jf['on']) || !empty($jf['enc'])) return false;", "        if (!empty($jf['enc'])) return false;"),
 ('x-sees-all', EXP, "                    if (!isset($sees[$d['id']])) continue;\n", ""),   # (jfkeep) a due file's own ID: its keys may be k<ID>
 ('x-gone-told', EXP, "                elseif (empty($p['active'])) $why = 'gone';\n", ""),
 ('x-day-twice', EXP, "            if (isset($told['_day']) && $told['_day'] === $today) { $row['note'] = 'mailed today already: tomorrow'; $out['rows'][] = $row; continue; }\n", ""),
 ('x-no-lock-recheck', EXP, "                if (isset($told['_day']) && $told['_day'] === $today) {   // another run mailed it a moment ago", "                if (false) {   // another run mailed it a moment ago"),
 ('x-no-unclaim', EXP, "                        files_expiry_write_told($oci, $rid, $tid, $before);\n", ""),
 ('x-guard-off', EXP, "        if ($out['mails'] > max(FILES_EXPIRY_MAX_MAILS, isset($opts['upto']) ? (int)$opts['upto'] : 0)) { $out['guard'] = true; return $out; }\n", ""),
 ('x-dry-sends', EXP, "        if ($dry || !$plan) return $out;", "        if (!$plan) return $out;"),
 ('x-name-unescaped', EXP, "                '<strong>' . penumbra_email_h($f['name']) . '</strong>'", "                '<strong>' . $f['name'] . '</strong>'"),
 ('x-prune-all', EXP, "files_expiry_days($t['e'], $today) > FILES_EXPIRY_LATE_DAYS + 60) unset($told[$k]);", "files_expiry_days($t['e'], $today) > -100000) unset($told[$k]);"),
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
    d = tempfile.mkdtemp(prefix='pnbjfdocmut-')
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
    d = tempfile.mkdtemp(prefix='pnbjfdocctl-')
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
