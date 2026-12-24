# fsweep (2026-12-23): each mutant breaks one rule of the journal files' holds, commits, order of locks, audit or history
# (manage_journal.php: file_hold, file_history, the storing part of add, the download's audit row) - and section SB of
# test_jfiles.php must go RED on every one. Only that section runs (with what comes before the first one and the functions
# the others define), so a mutant takes seconds.
#   py -3 mutants_fsweep_srv_holds.py [--app <app dir>] [--lanes N] [--only name,name] [--anchors] [name ...]      (no --app: live).
#   Each mutant's copy goes in a temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
if '--only' in args:
    i = args.index('--only'); args[i:i + 2] = args[i + 1].split(',')
SECTION = 'SB'
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
MJ = 'manage_journal.php'
M = [
 # a file's own hold released while its report is on hold: the report's holds it, with that hold's time, person and reason
 ('own-release-clears', MJ, "        $byRep = !$on && $hold;", "        $byRep = false;"),
 ('own-release-own-time', MJ, "array(':r_at' => (string)$hold['HOLD_AT6'],", "array(':r_at' => (string)$f['HOLD_AT6'],"),
 ('own-release-not-versions', MJ, "            else journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET \" . $hSet", "            elseif (!$byRep) journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET \" . $hSet"),
 ('own-release-not-told', MJ, "'held' => (bool)($on || $byRep), 'by_report' => (bool)$byRep,", "'held' => (bool)$on, 'by_report' => false,"),
 ('own-release-audit-plain', MJ, "($byRep ? ': the report\\'s hold holds it still' : '')", "''"),
 # a private thread's live file is not named; one whose note is deleted meanwhile goes
 ('private-live-named', MJ, "        if (!$isDel && !$noName) {", "        if (false) {"),
 ('private-own-flag-only', MJ, "                if (journalNoteThreadPrivate($fn, $rid)) $noName = true;", "                if (journalNoteIsPrivate($fn)) $noName = true;"),
 ('private-named-in-audit', MJ, "($noName ? 'a private thread\\'s journal file' :", "($fPriv ? 'a private thread\\'s journal file' :"),
 ('private-all-nameless', MJ, "        $noName = $fPriv;", "        $noName = true;"),
 ('release-as-it-was-read', MJ, "            if (!$on) $privGone = journalFilesReleasedPrivate($oci, $rid, $fid);", "            if (!$on && $isDel && $fPriv) $privGone = journalFilesReleasedPrivate($oci, $rid, $fid);"),
 # the files the caller cannot see
 ('unseen-counts-noteless', MJ, "        $unseen = max(0, min($files - $kept, ($nn ? (int)$nn[0]['N'] : 0) - $seen));", "        $unseen = max(0, $files - $kept - $seen);"),
 ('unseen-of-other-reports', MJ, "SELECT COUNT(ATTACH_FILE_ID) AS N FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid\"", "SELECT COUNT(ATTACH_FILE_ID) AS N FROM PENUMBRA_JOURNAL WHERE REPORT_ID >= :rid\""),
 ('unseen-not-told', MJ, "'deleted' => $kept, 'unseen' => $unseen);", "'deleted' => $kept);"),
 ('held-of-unlisted', MJ, "                $lh = array_intersect_key($lh, $listed);\n", ""),
 # two at once
 ('hold-on-old-version', MJ, "HOLD_REASON = :h_why WHERE ID = :fid AND OWNER_KIND = 'note' AND HOLD_AT IS NULL\",\n                array(':h_by' => (string)$currentUserKey", "HOLD_REASON = :h_why WHERE ID = :fid AND HOLD_AT IS NULL\",\n                array(':h_by' => (string)$currentUserKey"),
 ('release-of-old-version', MJ, "\" WHERE ID = :fid AND OWNER_KIND = 'note' AND HOLD_AT IS NOT NULL\", $hB", "\" WHERE ID = :fid AND HOLD_AT IS NOT NULL\", $hB"),
 ('changed-as-failed', MJ, "            if ($n !== 1) { $moved = true; throw", "            if ($n !== 1) { throw"),
 ('hold-no-lock', MJ, "            journalFilesRulesHold($oci, $rid, true);\n            $hold = journalFilesReportHold($rid);", "            $hold = journalFilesReportHold($rid);"),
 ('hold-not-read-again', MJ, "            journalFilesRulesHold($oci, $rid, true);\n            $hold = journalFilesReportHold($rid);", "            journalFilesRulesHold($oci, $rid, true);"),
 ('hold-read-before-lock', MJ, "            journalFilesRulesHold($oci, $rid, true);\n            $hold = journalFilesReportHold($rid);", "            $hold = journalFilesReportHold($rid);\n            journalFilesRulesHold($oci, $rid, true);"),
 ('hold-goes-on-unlocked', MJ, "        if ($must) throw $e;\n", ""),
 ('add-no-lock', MJ, "                    $ruled = journalFilesRulesHold($ociF, $report_id);", "                    $ruled = true;"),
 ('add-lock-after-look', MJ, "                    $ruled = journalFilesRulesHold($ociF, $report_id);", "                    journalFileHoldNew($ociF, $attach_file_id, $report_id); $ruled = journalFilesRulesHold($ociF, $report_id); if (0)"),
 ('add-not-held', MJ, "                    journalFileHoldNew($ociF, $attach_file_id, $report_id);   // (2026-12-19, jfdel)", "                    //"),
 ('add-no-second-look', MJ, "                    if ($ruled === false) journalFileHoldLate($ociF, $attach_file_id, $report_id, $dset);", "                    //"),
 ('late-no-lock', MJ, "        if (!journalFilesRulesHold($oci, $reportId)) return;   // said in the log\n", ""),
 ('late-not-committed', MJ, "journalKeepMoves(array($row), $was, $now));\n        if (!oci_commit($oci)) throw new Exception('the commit failed');\n", "journalKeepMoves(array($row), $was, $now));\n"),
 ('late-fails-the-upload', MJ, "        @oci_rollback($oci);\n        error_log('[PENUMBRA JOURNAL] file ' . (int)$fid . ' was saved;", "        @oci_rollback($oci); throw $e;\n        error_log('[PENUMBRA JOURNAL] file ' . (int)$fid . ' was saved;"),
 ('add-filing-before-bytes', MJ, "        if ($scope === 'row' && !$fileFirst) {", "        if ($scope === 'row') {"),
 ('add-file-no-filing', MJ, "                    if ($scope === 'row') {   // (fsweep) the filing held from here, see above", "                    if (false) {"),
 ('add-text-no-filing', MJ, "        if ($scope === 'row' && !$fileFirst) {", "        if (false) {"),
 ('version-of-unheld', MJ, "            journalFileHoldNew($oci, $newId, $rid);", "            //"),
 # what is said, in the answer and in the audit
 ('hold-words-new-only', MJ, "                $nHeld = $n + $own;", "                $nHeld = $n;"),
 ('hold-own-counted-after', MJ, "                    $own = $oc ? (int)$oc[0]['N'] : 0;", "                    $own = 0;"),
 ('hold-audit-no-own', MJ, " + ($own ? array('held_before' => $own) : array()),", ","),
 ('release-own-not-said', MJ, "                    . (($hs && $hs['held']) ? ' ' .", "                    . (false ? ' ' ."),
 ('release-kept-are-due', MJ, "SELECT COUNT(CASE WHEN \" . journalKeepSql('d') . \" THEN 1 END) AS DUE,", "SELECT COUNT(*) AS DUE,"),
 ('release-held-are-due', MJ, " AND d.HOLD_AT IS NULL AND d.DELETED_AT < SYSTIMESTAMP", " AND d.DELETED_AT < SYSTIMESTAMP"),
 ('release-another-stays', MJ, "($due ? ($kLeft === 1 ? 'Another stays' :", "(true ? ($kLeft === 1 ? 'Another stays' :"),
 # saved is said, and only then
 ('summary-fails-the-answer', MJ, "            catch (Throwable $se) { error_log(", "            catch (Throwable $se) { throw $se; error_log("),
 ('due-fails-the-release', MJ, "            } catch (Throwable $de) {\n", "            } catch (Throwable $de) {\n                throw $de;\n"),
 ('note-commit-not-looked-at', MJ, "            if (!oci_commit(getOci8Connection())) { @oci_rollback(getOci8Connection()); throw new Exception('the note\\'s commit failed'); }", "            oci_commit(getOci8Connection());"),
 ('edit-commit-not-looked-at', MJ, "    $kept = oci_commit($oci);   // (2026-12-23, fsweep) looked at", "    $kept = true; oci_commit($oci);   //"),
 ('a-bare-commit', MJ, "        if (!oci_commit($oci)) { @oci_rollback($oci); throw new Exception('Failed to update the row toggle.'); }", "        oci_commit($oci);"),
 # one download, one row
 ('again-half-an-hour', MJ, "$now - (int)$parts[$pKey] <= 300;", "$now - (int)$parts[$pKey] <= 1800;"),
 ('again-writes', MJ, "            if ($first ? $same : $had) return;", "            if (!$first && $had) return;"),
 ('any-first-part-skipped', MJ, "            $same = $had && !empty($meta['AGAIN']) &&", "            $same = $had &&"),
 ('again-not-passed-on', MJ, "            if ($again) $m['AGAIN'] = 1;", "            //"),
 # the history
 ('history-newest-only', MJ, "            if (!in_array((int)$v['ID'], $fids, true)) $fids[] = (int)$v['ID'];\n", ""),
 ('history-no-zip-of-earlier', MJ, "        $b[':hz' . $i] = ' (' . implode('|', $chunk) . '):'; $or[] = 'REGEXP_LIKE(\"AFTER\", :hz' . $i . ')';\n", ""),
 ('history-any-files-hold', MJ, "            if ($scope === 'file') { if (!isset($a['file_id']) || !in_array((int)$a['file_id'], $fids, true)) continue; }", "            if ($scope === 'file') { }"),
 ('history-old-number-dropped', MJ, "((int)$a['report_id'] !== (int)$reportId && $scope !== 'file')", "(int)$a['report_id'] !== (int)$reportId"),
 ('history-holds-to-all', MJ, "    if ($admin) {\n        $hb = array(", "    if (true) {\n        $hb = array("),
 ('history-holds-cut', MJ, "        $hr = journalAuditWhole($hr);\n", ""),
 ('history-rows-cut', MJ, "        $rows = journalAuditWhole($rows);\n", ""),
 ('history-added-newest', MJ, "                if ($fv) { $out['added_at']", "                if (false) { $out['added_at']"),
 ('history-added-live-only', MJ, "            if ($fid > 0 && $filesOn) {\n                $fv = queryViaOci8(", "            if ($nid > 0 && $fid > 0 && $filesOn) {\n                $fv = queryViaOci8("),
 ('history-refused-no-version', MJ, "                    if (!empty($a['version'])) $e['version'] = (int)$a['version'];   // (fsweep) an earlier version: it read as the file itself\n", ""),
]
only = [a for a in args if a]

def reduced():   # what comes before the first section, the functions of the others, this section, the end
    ls = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    heads = [(i, m.group(1)) for i, m in ((i, re.match(r'// =+ ([A-Z]{1,2}): ', l)) for i, l in enumerate(ls)) if m]
    tail = next(i for i, l in enumerate(ls) if l.startswith('// ---- what PHP said along the way'))
    out = ls[:heads[0][0]]
    for k, (i, n) in enumerate(heads):
        sec = ls[i:heads[k + 1][0] if k + 1 < len(heads) else tail]
        if n == SECTION: out += sec; continue
        j = 0
        while j < len(sec):
            if re.match(r'function \w+\(', sec[j]):
                e = j
                if not re.search(r'\}\s*(//.*)?$', sec[j]) or sec[j].count('{') != sec[j].count('}'):
                    e = j + 1
                    while e < len(sec) and not sec[e].startswith('}'): e += 1
                out += sec[j:e + 1]; j = e
            j += 1
    return '\n'.join(out + ls[tail:])
SUITE = reduced()

def run_suite(d):
    os.makedirs(os.path.join(d, 't', 'jfiles')); os.makedirs(os.path.join(d, 'tmp'))
    t = os.path.join(d, 't', 'jfiles', 'test_jfiles.php'); open(t, 'w', encoding='utf-8', newline='\n').write(SUITE)
    env = dict(os.environ); env['TEMP'] = env['TMP'] = os.path.join(d, 'tmp')
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', t, d],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=env)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old) if old else 0
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbfsholdsmut-')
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
    if '--anchors' in only:   # only check each mutant's text is there, once
        bad = 0
        for name, fn, old, new in M:
            s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
            c = s.count(old)
            if c != 1: bad += 1; print('%-30s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    d = tempfile.mkdtemp(prefix='pnbfsholdsctl-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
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
            res.append((name, verdict)); print('%-30s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
