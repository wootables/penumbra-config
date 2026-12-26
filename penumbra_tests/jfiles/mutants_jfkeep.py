# jfkeep (2026-12-20): each mutant breaks one rule of keep periods - the rule's keep-until dates (manage_journal.php's
# RETENTION PERIODS helpers), files_settings saving, telling and moving them, Edit details (file_details) and a new version
# (file_version) keeping or moving a file's date, a new file's stamp, the list's word on them, every removal keeping a file
# to its date (a private thread's delete, a hold's release, the journal's clear, the report's purge, the purge script), the
# files_purge job's count and the files_expiry job's word when a keep period is over, (delwords) the notes' keep-until
# dates the page's delete question reads - and test_jfiles.php must go RED on every one. The page's mutants are in mutants_jfkeep_client.py.
#   py -3 mutants_jfkeep.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live). Each mutant's copy goes in a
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
MJ, JOB, EXP, CLI, PRD = 'manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'purge_report_cli.php', 'purge_report_data.php'
M = [
 # the pure parts: a keep period, what it counts from, a date, the rule's date, shorter, the SQL that keeps a file
 ('clean-no-max', MJ, "&& (int)$v >= 1 && (int)$v <= JOURNAL_KEEP_YEARS_MAX) return (int)$v;", "&& (int)$v >= 1) return (int)$v;"),
 ('clean-forever-any-case', MJ, "    if ($v === 'forever') return 'forever';\n    if ((is_int($v)", "    if (is_string($v) && strtolower($v) === 'forever') return 'forever';\n    if ((is_int($v)"),
 ('from-any', MJ, "return (is_string($v) && in_array($v, array('added', 'doc', 'expiry'), true)) ? $v : false;", "return is_string($v) ? $v : false;"),
 ('ymd-before-1900', MJ, "(int)$m[1] < 1900 ||", "(int)$m[1] < 1800 ||"),
 ('ymd-no-checkdate', MJ, " || !checkdate((int)$m[2], (int)$m[3], (int)$m[1])) return false;\n    return $s;", ") return false;\n    return $s;"),
 ('rule-unlisted-none', MJ, "        if (!$type) return false;\n        $keep = isset($type['keep'])", "        if (!$type) return '';\n        $keep = isset($type['keep'])"),
 ('rule-doc-ignored', MJ, "    $base = $from === 'doc' ?", "    $base = false ?"),
 ('rule-expiry-ignored', MJ, ": ($from === 'expiry' ? $ymd(", ": (false ? $ymd("),
 ('rule-years-as-months', MJ, "journalAddMonths($base, $keep * 12);", "journalAddMonths($base, $keep);"),
 ('rule-no-added-fallback', MJ, "    if ($base === '') $base = $ymd(isset($f['ADDED']) ? $f['ADDED'] : null);\n", ""),
 ('shorter-from-none', MJ, "    if ($old === '') return false;\n    return $new === ''", "    return $new === ''"),
 ('sql-last-day-gone', MJ, "'.RETAIN_UNTIL IS NULL OR ' . $a . '.RETAIN_UNTIL < TRUNC(SYSDATE))';", "'.RETAIN_UNTIL IS NULL OR ' . $a . '.RETAIN_UNTIL <= TRUNC(SYSDATE))';"),
 ('write-no-versions', MJ, "    journalOciRun($oci, \"UPDATE PENUMBRA_FILES v SET RETAIN_UNTIL = TO_DATE(:k, 'YYYY-MM-DD') WHERE v.REPORT_ID = :rid AND \" . journalFileVersionsWhere('v'),\n"
                           "        array(':k' => $k, ':rid' => (int)$reportId, ':vr_root' => (int)$root, ':vr_root2' => (int)$root));\n", ""),
 ('stamp-nothing', MJ, "    if ($k === false || $k === '') return '';\n    journalKeepWrite(", "    return '';\n    journalKeepWrite("),
 ('moves-hand-moves', MJ, "        $follows = $o === false ? $was === '' : $o === $was;", "        $follows = $o !== false || $was === '';"),
 ('moves-back-not-dated', MJ, "        $follows = $o === false ? $was === '' : $o === $was;", "        $follows = $o !== false && $o === $was;"),
 ('moves-no-change-kept', MJ, "        if ($n === false || $n === $was) continue;", "        if ($n === false) continue;"),
 ('apply-no-versions', MJ, "            journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = TO_DATE(:k, 'YYYY-MM-DD') WHERE REPORT_ID = :rid AND OWNER_KIND = '\" . JOURNAL_FILES_VERSION_KIND . \"'\"\n", "            if (0) journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = TO_DATE(:k, 'YYYY-MM-DD') WHERE REPORT_ID = :rid AND OWNER_KIND = '\" . JOURNAL_FILES_VERSION_KIND . \"'\"\n"),
 # the settings: kept, told, saved, the dates they give moved
 ('set-type-keep-dropped', MJ, "        $types[] = array('name' => $name, 'group' => $group, 'months' => $mo) + journalKeepPair($kp, $kf);", "        $types[] = array('name' => $name, 'group' => $group, 'months' => $mo);"),
 ('set-default-dropped', MJ, "    return array('types' => $types, 'notify' => $notify) + journalKeepPair($dk, $df);", "    return array('types' => $types, 'notify' => $notify);"),
 ('set-default-unchecked', MJ, "    if ($dk === false) { $errs[] = 'Files with no type are kept", "    if ($dk === false) { $dk = null; } if (false) { $errs[] = 'Files with no type are kept"),
 ('set-view-no-keep', MJ, "$o = array('types' => $s['types'], 'can_edit' => $mayEdit) + array_intersect_key($s, array('keep' => 1, 'keep_from' => 1))", "$o = array('types' => $s['types'], 'can_edit' => $mayEdit)"),
 ('panel-no-keep', MJ, "            + array_intersect_key($set, array('keep' => 1, 'keep_from' => 1))   // (2026-12-20, jfkeep) the report's own keep period\n", ""),
 ('set-no-confirm-asked', MJ, "                if ($short && empty($data['keep_confirm'])) throw new Exception('files kept for less time, not confirmed');\n", ""),
 ('set-confirm-ignored', MJ, "                if ($short && empty($data['keep_confirm'])) throw new Exception(", "                if ($short) throw new Exception("),
 ('set-moves-not-written', MJ, "                if ($moves) journalKeepApply($oci, $rid, $moves);\n", ""),
 ('set-moves-other-reports', MJ, " FROM PENUMBRA_FILES f WHERE f.REPORT_ID = :rid AND f.OWNER_KIND = 'note' FOR UPDATE\"", " FROM PENUMBRA_FILES f WHERE f.REPORT_ID >= :rid AND f.OWNER_KIND = 'note' FOR UPDATE\""),
 ('set-over-not-counted', MJ, "if ($m['now'] === '' || ($m['now'] !== JOURNAL_KEEP_FOREVER && strcmp($m['now'], $today) < 0)) $no++;", "if ($m['now'] === '') $no++;"),
 ('set-no-file-audit', MJ, "                foreach ($moves as $mf => $m) {\n                    if (!$m['note'] && isset($noteOf[$mf]))", "                foreach (array() as $mf => $m) {\n                    if (!$m['note'] && isset($noteOf[$mf]))"),
 ('set-audit-not-by-rule', MJ, "'now' => array('retain_until' => $m['now'] !== '' ? $m['now'] : null), 'by_rule' => 1)),", "'now' => array('retain_until' => $m['now'] !== '' ? $m['now'] : null))),"),
 ('history-no-rule', MJ, "                    if (!empty($a['by_rule'])) $e['rule'] = true;", ""),
 ('history-no-version-keep', MJ, "                    if (array_key_exists('retain_until', $a)) $e['keep'] = $a['retain_until'];", ""),
 # Edit details
 ('det-anyone-sets', MJ, "                if (!$mayKeep) $no(403,", "                if (false) $no(403,"),
 ('det-rule-refused', MJ, "                if ($data['retain_until'] === 'rule') {", "                if (false) {"),
 ('det-never-follows', MJ, "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, $over, $mayKeep);", "                $kNow = $kWas; $overNow = $over;"),
 ('det-hand-follows', MJ, "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, $over, $mayKeep);", "                list($kNow, $overNow) = journalKeepNext($kWas, $kWas, $kNew, $over, $mayKeep);"),
 ('det-unlisted-stays', MJ, "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, $over, $mayKeep);", "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld === false ? '-' : $kOld, $kNew, $over, $mayKeep);"),
 ('det-shortens', MJ, "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, $over, $mayKeep);", "                list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, $over, true);"),
 ('det-not-written', MJ, "                if ($kNow !== $kWas) journalKeepWrite($oci, $rid, $fid, journalFileRoot($head), $kNow);", ""),
 ('det-date-not-compared', MJ, "            if ($kWas !== '' || $kNow !== '') { $was['retain_until'] = $nul($kWas); $now['retain_until'] = $nul($kNow); }", ""),
 # a new version
 ('ver-no-restart', MJ, "            list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, !empty($h2['KEEP_OVER']), (bool)($isAdmin || $editor));", "            $kNow = $kWas; $overNow = !empty($h2['KEEP_OVER']);"),
 ('ver-hand-restarts', MJ, "            list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, !empty($h2['KEEP_OVER']), (bool)($isAdmin || $editor));", "            list($kNow, $overNow) = journalKeepNext($kWas, $kWas, $kNew, !empty($h2['KEEP_OVER']), (bool)($isAdmin || $editor));"),
 ('ver-shortens', MJ, "            list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, !empty($h2['KEEP_OVER']), (bool)($isAdmin || $editor));", "            list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, !empty($h2['KEEP_OVER']), true);"),
 ('ver-not-written', MJ, "            if ($kNow !== '' || $kWas !== '') journalKeepWrite($oci, $rid, $newId, $root, $kNow);", ""),
 ('ver-audit-no-keep', MJ, "            + ($kNow !== $kWas ? array('retain_until' => $kNow !== '' ? $kNow : null, 'was_retain_until' => $kWas !== '' ? $kWas : null) : array()))),", "            + array())),"),
 # a new file; the list's word
 ('upload-not-stamped', MJ, "                    journalKeepStamp($ociF, $report_id, $attach_file_id, $dset);", ""),
 ('meta-no-kr', MJ, "            if ($kr !== false && $kr === (string)$h['RETAIN_UNTIL']) $out[$id]['kr'] = 1;", "            if (false) $out[$id]['kr'] = 1;"),
 ('meta-no-ad', MJ, "if (isset($o['k'])) { $o['ad'] = substr((string)$h['CREATED_AT'], 0, 10); $keepFor[$id] = $h; }", "if (isset($o['k'])) { $keepFor[$id] = $h; }"),
 ('kept-until-30-days', MJ, "        'kept_until' => ($kr === JOURNAL_KEEP_FOREVER) ? null : (($kr !== '' && ($ku === null || strcmp($kr, $ku) > 0)) ? $kr : $ku),", "        'kept_until' => $ku,"),
 ('kept-no-keep', MJ, "    if ($kr !== '') $o['keep'] = $kr;   // (jfkeep) its keep-until date (JOURNAL_KEEP_FOREVER: for good)\n", ""),
 # every removal keeps a file to its date
 ('del-private-versions-go', MJ, "v.HOLD_AT IS NULL AND \" . journalKeepSql('v') . \" AND v.OWNER_KIND = '\"", "v.HOLD_AT IS NULL AND v.OWNER_KIND = '\""),
 ('del-private-goes', MJ, "$out['purged'] += journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES f WHERE f.ID = :fid AND f.HOLD_AT IS NULL AND \" . journalKeepSql('f')\n", "$out['purged'] += journalOciRun($oci, \"DELETE FROM PENUMBRA_FILES f WHERE f.ID = :fid AND f.HOLD_AT IS NULL\"\n"),
 ('del-no-keep-until', MJ, "        $out['keep_until'] = ($kr && isset($kr[0]['K']) && $kr[0]['K'] !== null) ? (string)$kr[0]['K'] : '';", "        $out['keep_until'] = '';"),
 ('del-says-30-days', MJ, "        $keepLong = $keptPub && $keepTo !== '' && ", "        $keepLong = false && $keepTo !== '' && "),
 ('release-private-goes', MJ, "f.HOLD_AT IS NULL AND \" . journalKeepSql('f') . \" AND f.DELETED_AT IS NOT NULL\"", "f.HOLD_AT IS NULL AND f.DELETED_AT IS NOT NULL\""),
 ('release-private-versions-go', MJ, "v.HOLD_AT IS NULL AND \" . journalKeepSql('v') . \" AND \" . journalFileVersionsWhere('v'),\n                array(':rid' => (int)$reportId, ':vr_root' => $root", "v.HOLD_AT IS NULL AND \" . journalFileVersionsWhere('v'),\n                array(':rid' => (int)$reportId, ':vr_root' => $root"),
 ('release-says-goes', MJ, "        $kLong = $isDel && $kTo !== ''", "        $kLong = false && $kTo !== ''"),
 ('release-report-all-due', MJ, "SELECT COUNT(CASE WHEN \" . journalKeepSql('d') . \" THEN 1 END) AS DUE,", "SELECT COUNT(*) AS DUE,"),
 ('clear-purges-kept', MJ, " AND f.HOLD_AT IS NULL\"\n        . \" AND \" . journalKeepSql('f') . \" AND NOT EXISTS", " AND f.HOLD_AT IS NULL\"\n        . \" AND NOT EXISTS"),
 ('clear-private-unmarked', MJ, " WHERE j.REPORT_ID = :rid AND EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL p", " WHERE j.REPORT_ID = :rid AND f.HOLD_AT IS NOT NULL AND EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL p"),
 ('purge-data-no-keep', PRD, "                . \" AND (f.RETAIN_UNTIL IS NULL OR f.RETAIN_UNTIL < TRUNC(SYSDATE))\"\n", ""),
 ('purge-cli-no-keep', CLI, "' AND HOLD_AT IS NULL AND (RETAIN_UNTIL IS NULL OR RETAIN_UNTIL < TRUNC(SYSDATE))' : '';", "' AND HOLD_AT IS NULL' : '';"),
 # the jobs
 ('job-kept-not-counted', JOB, "                $stats['kept_past'] = isset($kept[0]['N']) ? (int)$kept[0]['N'] : 0;", "                $stats['kept_past'] = 0;"),
 ('x-late-unbounded', EXP, "        if ($d < 1 || $d > FILES_KEEP_LATE_DAYS) return false;", "        if ($d < 1) return false;"),
 ('x-last-day-told', EXP, "        if ($d < 1 || $d > FILES_KEEP_LATE_DAYS) return false;", "        if ($d < 0 || $d > FILES_KEEP_LATE_DAYS) return false;"),
 ('x-told-again', EXP, "        return !(is_array($told) && isset($told['k']) && $told['k'] === $k);", "        return true;"),
 ('x-no-keep-files', EXP, "                if (files_keep_due((string)$f['RETAIN_UNTIL'], $today, $toldOf($rid, 'k' . $fid))) $dueBy", "                if (false) $dueBy"),
 ('x-deleted-told', EXP, " FROM PENUMBRA_FILES f WHERE f.OWNER_KIND = 'note' AND f.DELETED_AT IS NULL AND f.RETAIN_UNTIL IS NOT NULL\"", " FROM PENUMBRA_FILES f WHERE f.OWNER_KIND = 'note' AND f.RETAIN_UNTIL IS NOT NULL\""),
 ('x-told-not-kept', EXP, "if ($f['mark'] === 'k') { $told[$fid] = array('k' => $f['exp'], 't' => $today); continue; }", "if ($f['mark'] === 'k') { continue; }"),
 ('x-never-pruned', EXP, "files_expiry_days($t['k'], $today) > FILES_KEEP_LATE_DAYS + 60) unset($told[$k]);", "files_expiry_days($t['k'], $today) > 99999) unset($told[$k]);"),
 ('x-mail-no-section', EXP, "            . ($nk ? penumbra_email_section('Keep period ended', penumbra_email_kv_table($krows)) : '')", "            . ''"),
 # (2026-12-20, delwords) each note's file with its keep-until date, for the page's delete question
 ('dw-list-no-keep', MJ, "        $rows = journalNotesKeep((int)$report['ID'], $rows);   // (2026-12-20, delwords) each file's keep-until date: the panel's delete question\n", ""),
 ('dw-rows-no-keep', MJ, "        $rows = journalNotesKeep((int)$report['ID'], $rows);   // (2026-12-20, delwords) each file's keep-until date: a row card's delete question\n", ""),
 ('dw-one-no-keep', MJ, "utf8ize($rows ? journalNotesKeep((int)$report['ID'], journalVisibleNotes($rows, $currentUserKey)) : array())", "utf8ize($rows ? journalVisibleNotes($rows, $currentUserKey) : array())"),
 ('dw-keep-undated', MJ, "            . \" WHERE j.REPORT_ID = :rid AND f.RETAIN_UNTIL IS NOT NULL\", array(':rid' => (int)$reportId)) as $x) {", "            . \" WHERE j.REPORT_ID = :rid AND f.RETAIN_UNTIL IS NULL\", array(':rid' => (int)$reportId)) as $x) {"),
 ('dw-keep-no-store-check', MJ, "        if (!journalFilesReady()) return $rows;\n        $k = array();\n", "        $k = array();\n"),
 ('dw-keep-throws', MJ, "        error_log('[PENUMBRA JOURNAL] keep-until dates read failed: ' . $e->getMessage());\n", "        throw $e;\n"),
 ('dw-keep-every-note', MJ, "if (is_array($n) && isset($n['ID']) && isset($k[(int)$n['ID']])) $rows[$i]['ATTACH_KEEP'] = $k[(int)$n['ID']];", "if (is_array($n) && isset($n['ID']) && $k) $rows[$i]['ATTACH_KEEP'] = isset($k[(int)$n['ID']]) ? $k[(int)$n['ID']] : null;"),
 ('dw-keep-skip-files', MJ, "    if (!$any) return $rows;\n    try {\n        if (!journalFilesReady()) return $rows;\n        $k = array();", "    if ($any) return $rows;\n    try {\n        if (!journalFilesReady()) return $rows;\n        $k = array();"),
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
    d = tempfile.mkdtemp(prefix='pnbjfkeepmut-')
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
    todo = [m for m in M if not only or m[0] in only]
    if '--anchors' in only:   # only check each mutant's text is there, once
        bad = 0
        for name, fn, old, new in M:
            s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
            c = s.count(old)
            if c != 1: bad += 1; print('%-30s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    d = tempfile.mkdtemp(prefix='pnbjfkeepctl-')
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
