# fsweep (2026-12-23): each mutant undoes one fix of the sweep in the notes' half of the file store, or leaves out its guard - a delete
# and an edit against another person's request, a thread's privacy, the files that stay after a clear and a purge, Deleted
# files, a restore, the tool, the restored report's data - and test_jfiles.php's section SA must go RED on every one.
#   py -3 mutants_fsweep_srv_notes.py [--app <app dir>] [--lanes N] [--sec SA] [--only name,name] [name ...]      (no --app: live)
#   Only the section runs (--sec: another one, or several with commas), built as tools/jfparts.py builds its parts. Each mutant's
#   copy goes in a temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
#   A mutant's run stops at its first failed check; --all: every check that fails, the first six named.
#   --anchors: only whether each mutant's text is there, once.
import os, re, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
SRC = opt('--app', '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra')
LANES = min(3, int(opt('--lanes', '2')))
SEC = opt('--sec', 'SA').split(',')
only = [x for x in opt('--only', '').split(',') if x] + [x for x in args if x[:2] != '--']
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
MJ, PRD, CLI, RSR, CLR = 'manage_journal.php', 'purge_report_data.php', 'purge_report_cli.php', 'restore_server_report.php', 'penumbra_files_clear.php'
SAVE = "throw new Exception('The note could not be saved. Nothing was changed: try again.');"
M = [
 # an edit: the note held first, the database's no said, a private thread's words in no audit, a mail with the file's size
 ('edit-no-hold', MJ, "            journalOciRun($oci, \"SELECT ID FROM PENUMBRA_JOURNAL WHERE ID = :l_id AND REPORT_ID = :l_rid FOR UPDATE WAIT 30\", array(':l_id' => (int)$noteId, ':l_rid' => (int)$reportId));\n", ""),
 ('edit-wait-unsaid', MJ, "            " + SAVE + "\n        }\n        $shaC", "            throw $le;\n        }\n        $shaC"),
 ('edit-commit-unasked', MJ, "    if (!$kept) " + SAVE + "\n    return (int)$n;", "    return (int)$n;"),
 ('clear-commit-unasked', MJ, "    if (!$kept) " + SAVE + "\n    return $n;", "    return $n;"),
 ('edit-own-flag', MJ, "$note_private = journalNoteThreadPrivate($note, (int)$report['ID']);   // (fsweep) its thread's", "$note_private = journalNoteIsPrivate($note);   // (fsweep) its thread's"),
 ('edit-mail-no-size', MJ, "', ATTACH_NAME, ATTACH_SIZE' : '';   // (fsweep) + its size", "', ATTACH_NAME' : '';   // (fsweep) + its size"),
 ('words-private', MJ, "        'Could not change who sees this note. Please try again.',\n", ""),
 ('words-import', MJ, "        'The notes could not be imported. No notes were added.',\n", ""),
 ('words-edit', MJ, "        'The notes could not be imported. No notes were added.',\n        'The note could not be saved. Nothing was changed: try again.'\n", "        'The notes could not be imported. No notes were added.'\n"),
 # a delete: the notes held, and everything it decides by read again under the hold
 ('del-own-flag', MJ, "        $note_private = journalNoteThreadPrivate($note, (int)$report['ID']);\n        if (!$isAdmin", "        $note_private = journalNoteIsPrivate($note);\n        if (!$isAdmin"),
 ('del-no-hold', MJ, "\") ORDER BY ID FOR UPDATE WAIT 30\", $b);", "\") ORDER BY ID\", $b);"),
 ('del-private-as-read', MJ, "                    $note_private = journalNoteThreadPrivate($note, $report_id);\n", ""),
 ('del-private-only-set', MJ, "                    $note_private = journalNoteThreadPrivate($note, $report_id);\n", "                    $note_private = $note_private || journalNoteThreadPrivate($note, $report_id);\n"),
 ('del-by-outsider', MJ, "if ($note_private && !journalNoteVisibleTo($note, $report_id, $currentUserKey)) $delGone = true;", "if (false) $delGone = true;"),
 ('del-not-mine', MJ, "!journalCallerCanEditReport($report, $currentUserKey, $isAdmin)) $delNotMine = true;", "!journalCallerCanEditReport($report, $currentUserKey, $isAdmin)) $delNotMine = false;"),
 ('del-old-file', MJ, "                    $note = array_merge($note, array_diff_key($heldNow[$note_id], array('ID' => 1, 'PARENT_ID' => 1)));\n", ""),
 ('del-old-words', MJ, "                    if (isset($nowWords[$note_id])) $note = array_merge($note, $nowWords[$note_id]);\n", ""),
 ('del-old-words-reply', MJ, "{ if (isset($nowWords[(int)$rp['ID']])) $replies[$ri] = array_merge($rp, $nowWords[(int)$rp['ID']]); }", "{ }"),
 ('del-words-first-900', MJ, "foreach (array_chunk($del_ids, 900) as $wChunk) {", "foreach (array_chunk($del_ids, 90000) as $wi0 => $wChunk) { if (count($wChunk) > 900) throw new Exception('ORA-01795: maximum number of expressions in a list is 1000');"),
 ('del-wait-unsaid', MJ, "                throw new Exception(\"Failed to delete note. Please try again.\");\n            }\n            if ($delGone) {", "                throw $he;\n            }\n            if ($delGone) {"),
 # the last file of a cleared Shared note
 ('root-stays', MJ, "if ($rootOf) $emptyRoot = journalOciRun(", "if (false) $emptyRoot = journalOciRun("),
 ('root-with-text', MJ, " AND NVL(DBMS_LOB.GETLENGTH(r.NOTE_TEXT), 0) = 0 AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL c WHERE c.PARENT_ID = :er_id2", " AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL c WHERE c.PARENT_ID = :er_id2"),
 ('root-with-files', MJ, " AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL c WHERE c.PARENT_ID = :er_id2 AND c.REPORT_ID = :er_rid2)\"", " AND (:er_id2 = 0 OR :er_rid2 <> 0)\""),
 ('root-any-mode', MJ, "                && !empty(journalReportStateFlags($report)['shared'])) ? (int)$note['PARENT_ID'] : 0;", "                ) ? (int)$note['PARENT_ID'] : 0;"),
 ('root-not-told', MJ, "            + ($emptyRoot ? array('also_deleted' => array((int)$rootOf)) : array()));", "            );"),
 ('root-not-audited', MJ, "                . ($emptyRoot ? ', and the row\\'s shared note #' . $rootOf . ', which had nothing left on it' : ''));", "                );"),
 # a delete refused
 ('no-owner-only', MJ, "                if ($note_private) {\n                    $who =", "                if (false) {\n                    $who ="),
 ('no-file-as-text', MJ, "'message' => ($hasText || !$ownFile)\n", "'message' => (true)\n"),
 ('no-empty-as-file', MJ, "'message' => ($hasText || !$ownFile)\n", "'message' => ($hasText)\n"),
 ('no-clear-the-empty', MJ, ". ($canClear ? ' You can clear its text instead: the files stay.' : '')", ". ' You can clear its text instead: the files stay.'"),
 ('no-clear-the-older', MJ, "$canClear = $cs && (int)$cs['ID'] === $note_id;", "$canClear = (bool)$cs;"),
 ('no-clear-unsaid', MJ, "$canClear = $cs && (int)$cs['ID'] === $note_id;", "$canClear = false;"),
 # who sees a thread
 ('priv-gone-unsaid', MJ, "        if ($n < 1) {   // (2026-12-23, fsweep) deleted since it was read", "        if (false) {   // (2026-12-23, fsweep) deleted since it was read"),
 ('priv-files-shown', MJ, "$filesHidden = journalThreadKeptHide($oci, $report_id, $root);", "$filesHidden = 0;"),
 ('priv-mark-with-text', MJ, "array(':nc' => json_encode(array('private' => 1, 'ID' => (int)$c['ID'], 'deleted_as' => isset($c['deleted_as']) ? (string)$c['deleted_as'] : null)),", "array(':nc' => json_encode(array('private' => 1) + $c),"),
 ('priv-every-thread', MJ, "array(), array('root' => $root)) as $r) {\n        $c = journalKeptCopy($r);\n        if (!is_array($c) || !empty($c['private']) || empty($c['ID'])) continue;\n        $is = function ($k) use ($c, $root) { return isset($c[$k]) && is_scalar($c[$k]) && (int)$c[$k] === $root; };\n        if (!$is('ID') && !$is('PARENT_ID') && !$is('thread_root')) continue;\n",
                          "array()) as $r) {\n        $c = journalKeptCopy($r);\n        if (!is_array($c) || !empty($c['private']) || empty($c['ID'])) continue;\n"),
 ('priv-files-untold', MJ, "'files_hidden' => $filesHidden, 'audience' => $audOut)));", "'audience' => $audOut)));"),
 ('priv-commit-unasked', MJ, "            if (!oci_commit($oci)) throw new Exception('the commit failed');\n        } catch (Throwable $pe) {", "            oci_commit($oci);\n        } catch (Throwable $pe) {"),
 ('priv-half-done', MJ, "            @oci_rollback($oci);\n            error_log('[PENUMBRA JOURNAL] set_private rolled back for note '", "            @oci_commit($oci);\n            error_log('[PENUMBRA JOURNAL] set_private rolled back for note '"),
 # a restore
 ('back-into-private', MJ, "    return $priv ? false : $root;", "    return $root;"),
 ('back-as-gone', MJ, "    return $priv ? false : $root;", "    return $priv ? null : $root;"),
 ('back-no-hold', MJ, "                    journalNotesHold($oci, $rid, array($pOld));   // held still", "                    // held still"),
 ('back-tells-anyone', MJ, "array('no_restore', ($pn && journalNoteVisibleTo($pn[0], $rid, $currentUserKey))", "array('no_restore', ($pn)"),
 ('back-old-key', MJ, "                    list($c['ROW_KEY'], $group[$gi]['filed']) = journalRestoreRowKey($c, $sigNow);\n", "                    $group[$gi]['filed'] = '';\n"),
 ('back-key-not-kept', MJ, "                        $fr['KEY_SIG'] = $keySig;\n", ""),
 ('back-own-key-tagged', MJ, "    if ($sig === $sigNow) return array($plain, '');", "    if ($sig === $sigNow) return array($rk, '');"),
 ('back-key-too-long', MJ, "    return strlen($tagged) <= journalRowKeyCapacity() ? array($tagged, $sig) : array($rk, '');", "    return array($tagged, $sig);"),
 ('back-key-no-hold', MJ, "                    $busy = journalFilingHold($report);\n", "                    $busy = null;\n"),
 ('back-key-unknown', MJ, "            if ($rowNotes && journalEnsureFiledFor($report) === 'error') {", "            if (false) {"),
 ('back-filed-unsaid', MJ, "                    . ($filedAs !== '' ? ' The report\\'s key columns", "                    . (false ? ' The report\\'s key columns"),
 ('back-of-300', MJ, "                $gk = journalKeptGroupKey($tc);\n                $group = journalKeptGroup($gk !== null ? journalKeptFiles($rid, 0, $see, $seeB, array('root' => $gk))", "                $gk = journalKeptGroupKey($tc);\n                $group = journalKeptGroup($gk !== null ? journalKeptFiles($rid, 0, $see, $seeB)"),
 # Deleted files
 ('kept-more-unsaid', MJ, "            if (count($kept) >= $most) {   // (fsweep)", "            if (false) {   // (fsweep)"),
 ('kept-longer-not', MJ, "$kept = journalKeptFiles($rid, 0, $see, $seeB, array(), $most);", "$kept = journalKeptFiles($rid, 0, $see, $seeB);"),
 ('kept-longer-any-number', MJ, "min(3000, max(300, (int)$_GET['most']))", "min(3000, (int)$_GET['most'])"),
 ('kept-thread-cut', MJ, "            if ($g !== null && isset($grp[$g])) $grp[$g] = count(", "            if (false) $grp[$g] = count("),
 ('kept-release-300', MJ, "journalKeptFiles($reportId, $fileId, '', array(), array('private' => 1))", "journalKeptFiles($reportId, $fileId)"),
 ('kept-first-uploader', MJ, " || $is(isset($row['ROOT_BY']) ? $row['ROOT_BY'] : null);", ";"),
 ('kept-first-uploader-sql', MJ, "\n            . \" OR EXISTS (SELECT 1 FROM PENUMBRA_FILES kv1 WHERE kv1.ID = PENUMBRA_FILES.VERSION_OF AND LOWER(TRIM(kv1.CREATED_BY)) = :kv_u3))\";", " . \" OR :kv_u3 = '-')\";"),
 ('kept-versions-unlisted', MJ, "                if (isset($keptVs[$id]) && $rts[$id]['download']) $o1['vs'] = $keptVs[$id];\n", ""),
 ('kept-version-newest', MJ, "        if ($keptFid > 0 && $vid === $keptFid) $vid = 0;   // the file itself", "        if ($keptFid > 0) $vid = 0;   // the file itself"),
 ('kept-version-any-file', MJ, "v.ID = :vid AND v.REPORT_ID = :rid AND v.DELETED_AT IS NOT NULL AND \"\n                    . journalFileVersionsWhere('v'),", "v.ID = :vid AND v.REPORT_ID = :rid AND (:vr_root = :vr_root2) AND \"\n                    . '1 = 1',"),
 # the journal cleared
 ('wipe-no-report-hold', MJ, "                journalFilesRulesHold($ociW, $rid, true);\n", ""),
 ('wipe-no-notes-hold', MJ, "                journalOciRows($ociW, \"SELECT ID FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid ORDER BY ID FOR UPDATE WAIT 30\", array(':rid' => $rid));\n", ""),
 ('wipe-held-only', MJ, "                . \" WHERE j.REPORT_ID = :rid AND EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL p WHERE p.REPORT_ID = :rid2\"\n", "                . \" WHERE j.REPORT_ID = :rid AND f.HOLD_AT IS NOT NULL AND EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL p WHERE p.REPORT_ID = :rid2\"\n"),
 ('wipe-copies-stay', MJ, "\"UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE REPORT_ID = :rid AND OWNER_KIND = 'note' AND DELETED_AT IS NOT NULL\"", "\"UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE REPORT_ID = :rid AND OWNER_KIND = 'none' AND DELETED_AT IS NOT NULL\""),
 ('wipe-own-flag-audit', MJ, "            if (isset($wipePriv[journalNoteThreadId($wm)])) {\n", "            if (!empty($wm['IS_PRIVATE'])) {\n"),
 ('wipe-wait-unsaid', MJ, "                throw new Exception(\"Failed to clear the journal. Please try again.\");\n            }\n            foreach (", "                throw $we;\n            }\n            foreach ("),
 # Manage Mode's Erase notes
 ('erase-not-marked', PRD, "                $filesKept = pnbFilesMarkKept($oracleConn, $rid, $currentUserKey, $pddPriv);\n", ""),
 ('erase-private-named', PRD, "            $pddPriv = pnbFilesPrivateOf($oracleConn, $rid);\n", "            $pddPriv = array();\n"),
 ('erase-no-transaction', PRD, "            $oracleConn->beginTransaction();\n            try {\n            $pddPriv", "            try {\n            $pddPriv"),
 ('erase-not-taken-back', PRD, "if ($oracleConn->inTransaction()) $oracleConn->rollBack();", "if ($oracleConn->inTransaction()) $oracleConn->commit();"),
 ('erase-rows-said', PRD, "                $n = 0; $filesKept = 0;\n", "                $filesKept = 0;\n"),
 ('erase-kept-unsaid', PRD, "        if ($filesKept) { $entry['files_kept'] = $filesKept; $keptTotal += $filesKept; }\n", ""),
 ('erase-kept-unaudited', PRD, "        if ($filesKept) { $audit['files_kept'] = $filesKept; }", ""),
 ('stay-no-hold', CLR, "\"SELECT ID FROM PENUMBRA_REPORTS WHERE ID = :id FOR UPDATE WAIT 10\",", "\"SELECT ID FROM PENUMBRA_REPORTS WHERE ID = :id\","),
 ('stay-no-notes-hold', CLR, "WHERE REPORT_ID = :id ORDER BY ID FOR UPDATE WAIT 30\") as $sql) {", "WHERE REPORT_ID = :id ORDER BY ID\") as $sql) {"),
 ('stay-own-flag', CLR, " AND (p.ID = NVL(j.PARENT_ID, j.ID) OR p.PARENT_ID = NVL(j.PARENT_ID, j.ID)))\");", " AND p.ID = j.ID)\");"),
 ('stay-copies', CLR, "\"UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE REPORT_ID = :id AND OWNER_KIND = 'note'", "\"UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE REPORT_ID = :id AND OWNER_KIND = 'none'"),
 ('stay-marked-again', CLR, "f.OWNER_KIND IN ('note', 'note_version') AND f.DELETED_AT IS NULL\"", "f.OWNER_KIND IN ('note', 'note_version')\""),
 ('stay-no-store-throws', CLR, "    return strpos((string)$e->getMessage(), 'ORA-00942') !== false ||", "    return"),
 # the tool, and a deleted report's data found again
 ('cli-not-marked', CLI, "                pnbFilesMarkKept($conn, $nid, 'PURGE', $filePriv);\n", ""),
 ('cli-private-named', CLI, "                    if ($tbl === 'PENUMBRA_JOURNAL') $filePriv = pnbFilesPrivateOf($conn, $nid);\n", ""),
 ('cli-row-before-key', CLI, "                    if ($tbl === 'PENUMBRA_JOURNAL') $filePriv", "                    if ($tbl === 'PENUMBRA_JOURNAL_TOGGLE') $filePriv"),
 ('cli-on-hold-goes', CLI, "    if ($onHold && !$opts['keep-held']) {\n        out(\"Refused.", "    if (false) {\n        out(\"Refused."),
 ('cli-dry-unsaid', CLI, "        if ($onHold && !$opts['keep-held']) out(\"With --commit", "        if (false) out(\"With --commit"),
 ('chain-no-files', RSR, "array('PENUMBRA_JOURNAL', 'PENUMBRA_JOURNAL_TOGGLE', 'PENUMBRA_FILES'), array(", "array('PENUMBRA_JOURNAL', 'PENUMBRA_JOURNAL_TOGGLE'), array("),
 ('chain-notes-only', RSR, "'PENUMBRA_FILES'), array('PENUMBRA_SNAPS', 'PENUMBRA_PRESETS')) as $chainTables", "'PENUMBRA_FILES')) as $chainTables"),
 ('chain-all-at-once', RSR, "'PENUMBRA_FILES'), array('PENUMBRA_SNAPS', 'PENUMBRA_PRESETS')) as $chainTables", "'PENUMBRA_FILES', 'PENUMBRA_SNAPS', 'PENUMBRA_PRESETS')) as $chainTables"),
 ('chain-own-not-first', RSR, "$relinkFrom !== $prior_report_id || $pnbJrnRows($prior_report_id, $chainTables) > 0) break;", "$relinkFrom !== $prior_report_id) break;"),
 # (2026-12-26, addfiles) a full report's refusal of a new note: the code by which "Add files" sends no more of them
 ('add-full-no-code', MJ, "'code' => 'cap', 'message' => 'This report has reached the maximum of ' . journalNoteCap($report) . ' journal notes. Delete old notes first.'));   // (2026-12-26, addfiles)", "'message' => 'This report has reached the maximum of ' . journalNoteCap($report) . ' journal notes. Delete old notes first.'));   // (2026-12-26, addfiles)"),
 ('add-share-no-code', MJ, "            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'cap', 'message' => $capMsg));\n            exit;", "            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'message' => $capMsg));\n            exit;"),
]

def reduced():   # the suite's text with only the sections asked for, and the other ones' functions
    L = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    heads = [(i, m.group(1)) for i, m in ((i, re.match(r'// =+ ([A-Z]{1,2}): ', l)) for i, l in enumerate(L)) if m]
    tail = next(i for i, l in enumerate(L) if l.startswith('// ---- what PHP said along the way'))
    out = L[:heads[0][0]]
    for k, (i, n) in enumerate(heads):
        ls = L[i:(heads[k + 1][0] if k + 1 < len(heads) else tail)]
        if n in SEC: out += ls; continue
        j = 0
        while j < len(ls):
            if re.match(r'function \w+\(', ls[j]):
                e = j
                if not re.search(r'\}\s*(//.*)?$', ls[j]) or ls[j].count('{') != ls[j].count('}'):
                    e = j + 1
                    while e < len(ls) and not ls[e].startswith('}'): e += 1
                out += ls[j:e + 1]; j = e
            j += 1
    return '\n'.join(out + L[tail:])

def run_suite(d, first=False):   # first: stopped at the first check that fails - the run is RED then, whatever comes after
    os.makedirs(d + '/tmp'); os.makedirs(d + '/t')
    open(d + '/t/test_jfiles.php', 'w', encoding='utf-8', newline='\n').write(TEXT)
    env = dict(os.environ); env.pop('__COMPAT_LAYER', None); env['TEMP'] = env['TMP'] = os.path.join(d, 'tmp')
    p = subprocess.Popen([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', d + '/t/test_jfiles.php', d],
                         stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
    guard = threading.Timer(1800, p.kill); guard.start(); out = []
    try:
        for b in p.stdout:
            l = b.decode('utf-8', 'replace').rstrip()
            if l: out.append(l)
            if first and l.startswith('FAIL '): p.kill(); out.append('RESULT: RED'); break
        p.stdout.close(); p.wait()
    finally:
        guard.cancel()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def copy(d):
    for f in FILES: shutil.copy(os.path.join(SRC, f), d)

def text(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def one(m):
    name, fn, old, new = m
    s = text(fn); c = s.count(old)
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbfsnotes-')
    try:
        copy(d); open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time(); out, fails = run_suite(d, '--all' not in args); last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + ' '.join(out[-8:])[:500]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    if '--anchors' in args:
        bad = [(m[0], text(m[1]).count(m[2])) for m in M if text(m[1]).count(m[2]) != 1]
        for n, c in bad: print('%-26s ANCHOR %d' % (n, c))
        print('anchors: %d of %d bad' % (len(bad), len(M))); sys.exit(1 if bad else 0)
    TEXT = reduced()
    d = tempfile.mkdtemp(prefix='pnbfsnotesctl-')
    try:
        copy(d); out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True); sys.exit(2)
    print('control GREEN, %d checks' % sum(1 for l in out if l.startswith('PASS ')), flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, [m for m in M if not only or m[0] in only]):
            res.append((name, verdict)); print('%-26s %-10s %4ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
