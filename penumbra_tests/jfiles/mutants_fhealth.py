# fhealth (2026-12-21): each mutant breaks one rule of the Health page's File storage card - the store's figures (in use,
# versions, deleted, the notes' own copies and those not moved, the last 7 days, the reports with the most, the words-read
# states), the uploads waiting (the 15 minutes, swept only when asked, a held one left, a dropped one gone, a piece with no
# meta), the backup's file store (its names, its cache), Oracle's own count (both parts, asked again a day / an hour later),
# the nightly totals (the days kept, pruned, none without a store), the growth that warns (past, not at; 0 never; the
# default), the card (its titles escaped, opened when it warns, the month labels), the chip, the Health page's use of it
# (admins only, swept only on the page, the warning's card, never part of ok) and the clean-up job's nightly write (after
# the clean-up, never on a dry run) - and test_jfiles.php must go RED on every one. The charts' page code is in
# mutants_fhealth_client.py.
#   py -3 mutants_fhealth.py [--app <app dir>] [--suite <test_jfiles.php>] [--lanes N] [name ... | --anchors]
#   (no --app: live). Each mutant's copy goes in a temp folder, removed after. A control run (no mutant) goes first: it
#   must be GREEN, or nothing is judged.
import os, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
SUITE = os.path.join(HERE, 'test_jfiles.php')
if '--suite' in args:
    i = args.index('--suite'); SUITE = args[i + 1]; del args[i:i + 2]
LANES = 4
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php',
         'penumbra_files_health.php', 'db_backup_lib.php', 'penumbra_home.php', 'health.php', 'penumbra_health.php')   # (fhealth) the card's lib and what reads it
FHL, PH, HP, JOB = 'penumbra_files_health.php', 'penumbra_health.php', 'health.php', 'files_purge_job.php'
M = [
 # settings
 ('set-warn-default-1', FHL, "max(0.0, (float)$c['week_warn_gb']) : 2.0;", "max(0.0, (float)$c['week_warn_gb']) : 1.0;"),
 ('set-warn-negative', FHL, "max(0.0, (float)$c['week_warn_gb'])", "(float)$c['week_warn_gb']"),
 ('set-keep-no-clamp', FHL, "max(30, min(3660, (int)$c['daily_keep_days']))", "(int)$c['daily_keep_days']"),
 # the store's figures
 ('db-kinds-all', FHL, "return \"OWNER_KIND IN ('note', 'note_version')\";", "return \"1 = 1\";"),
 ('db-live-has-deleted', FHL, "SUM(CASE WHEN OWNER_KIND = 'note' AND DELETED_AT IS NULL THEN 1 ELSE 0 END) AS LN,", "SUM(CASE WHEN OWNER_KIND = 'note' THEN 1 ELSE 0 END) AS LN,"),
 ('db-versions-has-deleted', FHL, "AS LB,\"\n            . \" SUM(CASE WHEN OWNER_KIND = 'note_version' AND DELETED_AT IS NULL THEN 1 ELSE 0 END) AS VN,", "AS LB,\"\n            . \" SUM(CASE WHEN OWNER_KIND = 'note_version' THEN 1 ELSE 0 END) AS VN,"),
 ('db-top-versions-has-deleted', FHL, "AS B,\"\n                . \" SUM(CASE WHEN OWNER_KIND = 'note_version' AND DELETED_AT IS NULL THEN 1 ELSE 0 END) AS VN,", "AS B,\"\n                . \" SUM(CASE WHEN OWNER_KIND = 'note_version' THEN 1 ELSE 0 END) AS VN,"),
 ('db-copies-no-data', FHL, "SELECT SUM(CASE WHEN ATTACH_DATA IS NOT NULL THEN 1 ELSE 0 END) AS CN,", "SELECT COUNT(*) AS CN,"),
 ('db-not-moved-flip', FHL, "SUM(CASE WHEN ATTACH_FILE_ID IS NULL THEN 1 ELSE 0 END) AS NM", "SUM(CASE WHEN ATTACH_FILE_ID IS NOT NULL THEN 1 ELSE 0 END) AS NM"),
 ('db-week-30', FHL, "NUMTODSINTERVAL(:d, 'DAY')\", array(':d' => 7));", "NUMTODSINTERVAL(:d, 'DAY')\", array(':d' => 30));"),
 ('db-top-5', FHL, "FETCH FIRST \" . (int)PNB_FH_TOP . \" ROWS ONLY\"", "FETCH FIRST 5 ROWS ONLY\""),
 ('db-top-smallest', FHL, "ORDER BY B DESC, REPORT_ID FETCH", "ORDER BY B, REPORT_ID FETCH"),
 ('db-top-deleted-bytes-0', FHL, "ELSE 0 END), 0) AS DBYTES\"\n", "ELSE 0 END), 0) * 0 AS DBYTES\"\n"),
 ('db-text-reading-raw', FHL, "SELECT NVL(CASE WHEN TEXT_STATE LIKE 'reading %' THEN 'reading' ELSE TEXT_STATE END, 'not read') AS S", "SELECT NVL(TEXT_STATE, 'not read') AS S"),
 # the uploads waiting
 ('up-idle-60', FHL, "define('PNB_FH_UPLOAD_IDLE_MIN', 15);", "define('PNB_FH_UPLOAD_IDLE_MIN', 60);"),
 ('up-sweep-ignored', FHL, "            if ($sweep && $t !== false && $t < $idle) {", "            if ($t !== false && $t < $idle) {"),
 ('up-orphan-kept', FHL, "if ($sweep && !is_file($dir . '/' . $mm[1] . '.json') && $t !== false && $t < $idle) {", "if (false) {"),
 ('up-held-swept', FHL, "if (!flock($fp, LOCK_EX | LOCK_NB)) { fclose($fp); return null; }", "if (!flock($fp, LOCK_EX | LOCK_NB)) { fclose($fp); return true; }"),
 ('up-drop-no-mark', FHL, "            $m['dropped'] = time();\n", ""),
 ('up-dropped-counted', FHL, "if ($read && (!is_array($m) || !empty($m['dropped']))) {", "if ($read && !is_array($m)) {"),
 ('up-bad-counted', FHL, "if ($read && (!is_array($m) || !empty($m['dropped']))) {", "if ($read && is_array($m) && !empty($m['dropped'])) {"),
 # (bigdir) the uploads' folder follows journalBigDir's; one that can't be listed said so
 ('up-dir-default-temp', FHL, "? trim($cfg['journal_upload_dir']) : pnb_fh_state_dir();", "? trim($cfg['journal_upload_dir']) : sys_get_temp_dir();"),
 ('up-unlisted-words', FHL, "$out['error'] = 'the folder could not be listed by the web account: files over 25 MB are refused until it can be';", "$out['error'] = 'the folder could not be read';"),
 # the backup's file store
 # (bigdir) one this account may not open: the nightly job's latest count (at the cap: "at least"), its disk by the folder above
 ('bk-unlisted-walked', FHL, "        if (!pnb_fh_can_list($dir)) {\n            foreach (array_reverse(", "        if (false) {\n            foreach (array_reverse("),
 ('bk-night-oldest', FHL, "foreach (array_reverse(pnb_fh_daily_read(), true) as $night => $v) {", "foreach (pnb_fh_daily_read() as $night => $v) {"),
 ('bk-night-null-counted', FHL, "if (!isset($v['bkn'], $v['bkb'])) continue;", "if (!array_key_exists('bkn', $v)) continue;"),
 ('bk-night-not-capped', FHL, "$out['capped'] = $out['files'] >= PNB_FH_WALK_MAX;", "$out['capped'] = false;"),
 ('bk-free-no-parent', FHL, "            if ($f === false || $f === null) $f = @disk_free_space(dirname($dir));", "            if (false) $f = @disk_free_space(dirname($dir));"),
 ('bk-total-no-parent', FHL, "            if ($t === false || $t === null) $t = @disk_total_space(dirname($dir));", "            if (false) $t = @disk_total_space(dirname($dir));"),
 ('bk-card-night-unsaid', FHL, "(!empty($bk['night']) ? ' &middot; as the nightly clean-up job counted it, '", "(false ? ' &middot; as the nightly clean-up job counted it, '"),
 ('daily-bk-night-again', FHL, "$bkWalked = $bk['error'] === null && $bk['night'] === null;", "$bkWalked = $bk['error'] === null;"),
 ('bk-cache-off', FHL, "&& $now - (int)$k['at'] < 900) {", "&& $now - (int)$k['at'] < 0) {"),
 ('bk-cache-any-dir', FHL, "isset($k['at'], $k['dir'], $k['files'], $k['bytes']) && $k['dir'] === $dir &&", "isset($k['at'], $k['dir'], $k['files'], $k['bytes']) &&"),
 ('bk-upper-names', FHL, r"if (!preg_match('/^[0-9a-f]{64}\.bin$/D', (string)$fn)) continue;", r"if (!preg_match('/^[0-9a-f]{64}\.bin$/Di', (string)$fn)) continue;"),
 ('bk-any-folder', FHL, "if (!preg_match('/^[0-9a-f]{2}$/D', (string)$sub)) continue;", "if ($sub === '.' || $sub === '..') continue;"),
 # Oracle's own count
 # (bigdir) a refusal - of either part - leaves no PHP warning in the log
 ('or-warn-loud-1', FHL, "$f = @pnb_fh_q(", "$f = pnb_fh_q("),
 ('or-warn-loud-2', FHL, "$j = @pnb_fh_q(", "$j = pnb_fh_q("),
 ('or-refused-1h', FHL, "(empty($c['allowed']) && $age < 86400)", "(empty($c['allowed']) && $age < 3600)"),
 ('or-allowed-24h', FHL, "(!empty($c['allowed']) && $age < 3600)", "(!empty($c['allowed']) && $age < 86400)"),
 ('or-no-copies-index', FHL, "\" OR s.SEGMENT_NAME IN (SELECT l.INDEX_NAME FROM DBA_LOBS l WHERE l.OWNER = \" . $own . \" AND l.TABLE_NAME = 'PENUMBRA_JOURNAL' AND l.COLUMN_NAME = 'ATTACH_DATA'))\"", "\")\""),
 ('or-no-files-lob', FHL, "\" OR s.SEGMENT_NAME IN (SELECT l.SEGMENT_NAME FROM DBA_LOBS l WHERE l.OWNER = \" . $own . \" AND l.TABLE_NAME = 'PENUMBRA_FILES')\"", "\"\""),
 # the nightly totals
 ('day-keep-whole', FHL, "((int)$set['daily_keep_days'] - 1)", "(int)$set['daily_keep_days']"),
 ('day-no-prune', FHL, "        foreach (array_keys($days) as $k) { if (strcmp($k, $cut) < 0) unset($days[$k]); }\n", ""),
 ('day-no-store-writes', FHL, "            if (!pnb_fh_store_ready()) return array('error' => 'no file store on this server');\n", ""),
 # the growth that warns, the card, the chip
 ('warn-at-not-past', FHL, "&& $wk > $set['week_warn_bytes'];", "&& $wk >= $set['week_warn_bytes'];"),
 ('warn-zero-warns', FHL, "$out['over'] = $set['week_warn_bytes'] > 0 && $wk", "$out['over'] = $set['week_warn_bytes'] >= 0 && $wk"),
 ('warn-not-degraded', FHL, "$out['status'] = $out['over'] ? 'degraded' : 'ok';", "$out['status'] = 'ok';"),
 ('card-title-raw', FHL, "pnb_h($r['title'] !== '' ? $r['title'] : $r['id'])", "($r['title'] !== '' ? $r['title'] : $r['id'])"),
 ('card-not-opened', FHL, "$open = !empty($c['over']) || !empty($c['error']);", "$open = false;"),
 ('card-every-month', FHL, "$every = $slot >= 40 ? 1 : ($slot >= 20 ? 2 : 3);", "$every = 1;"),
 ('card-year-each', FHL, "($yLast !== date('Y', $ts) ? \" '\" . date('y', $ts) : '')", "(\" '\" . date('y', $ts))"),
 ('card-text-cut-unread', FHL, "$read = $g('ok') + $g('cut');", "$read = $g('ok');"),
 ('card-row-no-versions', FHL, "                    if ($r['versions']) $of[] =", "                    if (false) $of[] ="),
 ('chip-no-week', FHL, r"""$label = 'files' . ($wk !== null ? " \xC2\xB7 +" . pnb_fh_size($wk) . ' in 7 days' : '');""", "$label = 'files';"),
 # the Health page's use of it
 ('ph-files-always', PH, "        if (!empty($opts['files'])) {", "        if (true) {"),
 ('ph-sweep-always', PH, "pnb_files_health(array('sweep' => !empty($opts['files_sweep'])))", "pnb_files_health(array('sweep' => true))"),
 ('ph-no-warning', PH, "    if (!empty($snap['components']['files']['over']) && function_exists('pnb_fh_size')) {", "    if (false) {"),
 ('ph-files-sets-ok', PH, "    $snap['ok'] = $ok;\n", "    if (!empty($snap['components']['files']['over'])) $ok = false;\n    $snap['ok'] = $ok;\n"),
 ('hp-files-for-all', HP, "    'files'       => $wantDetail && !empty($isAdmin),", "    'files'       => $wantDetail,"),
 ('hp-sweep-on-json', HP, "    'files_sweep' => !$wantJson,", "    'files_sweep' => true,"),
 ('hp-warn-target', HP, "return array('pnbCardFiles', '');   // (fhealth)", "return array('pnbCardSched', '');   // (fhealth)"),
 ('hp-no-card', HP, "if (isset($snap['components']['files']['status']) && function_exists('pnb_fh_card')) echo pnb_fh_card($snap['components']['files']);", ""),
 # the clean-up job's nightly write
 ('job-daily-on-dry-run', JOB, "        if (!$opts['dry-run']) {\n            try {\n                if (!function_exists('pnb_fh_daily_write')", "        if (true) {\n            try {\n                if (!function_exists('pnb_fh_daily_write')"),
 ('job-daily-never', JOB, "                if (function_exists('pnb_fh_daily_write')) {", "                if (false) {"),
 ('job-daily-error-quiet', JOB, "files_purge_log(isset($fh['error']) ? 'Nightly totals for the Health page not written: ' . $fh['error']", "files_purge_log(isset($fh['error']) ? ''"),
]
only = [a for a in args if a != '--anchors']

def run_suite(d):
    # the suite's own temp folder, removed after the run even when the suite stops halfway: a plain one beside the copy (a
    # folder tempfile.mkdtemp makes grants OWNER RIGHTS, and in one of those a test's deny could bind its owner too)
    tmp = d + '-tmp'; os.mkdir(tmp)
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',
                        SUITE, d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=dict(os.environ, TMP=tmp, TEMP=tmp))
    shutil.rmtree(tmp, ignore_errors=True)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old) if old else 0
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbfhmut-')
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
    print('app: ' + SRC + '   suite: ' + SUITE, flush=True)
    if '--anchors' in args:   # only check each mutant's text is there, once
        bad = 0
        for name, fn, old, new in M:
            s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
            c = s.count(old)
            if c != 1: bad += 1; print('%-30s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    d = tempfile.mkdtemp(prefix='pnbfhctl-')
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
