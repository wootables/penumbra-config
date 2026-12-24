# fsweep (2026-12-23): each mutant breaks one rule the sweep put right in the night's jobs and on the Health page's File storage
# card - a file and its versions cleaned up together or not at all, the guard measuring every file due and its words, the
# nightly totals' file put aside when it can't be read, the expiry emails' words by the day and the files a night tells of,
# the card's words, its small tables' headings - and the suite must go RED on every one: test_jfiles.php (only the section
# named, with what comes before the first one and the functions the others define, so a mutant takes seconds) or, for the
# stylesheet, client_fh.py.
#   py -3 mutants_fsweep_jobs.py [--app <app dir>] [--lanes N] [--anchors] [name ...]      (no --app: live).
#   Each mutant's copy goes in a temp folder, removed after. A control run (no mutant) of every section used goes first: it
#   must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
SRC = os.path.abspath(SRC)
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php',
         'penumbra_files_health.php', 'db_backup_lib.php', 'penumbra_home.php', 'health.php', 'penumbra_health.php')
if os.path.isfile(os.path.join(SRC, 'penumbra_files_clear.php')): FILES += ('penumbra_files_clear.php',)
JOB, EXP, FHL, CSS = 'files_purge_job.php', 'files_expiry_job.php', 'penumbra_files_health.php', 'css/main.css'
RULE = ".pnb-fh-table table thead tr th { background: none !important; color: var(--text-muted); text-shadow: none; box-shadow: none; cursor: default; }\n"
M = [
 # J: a file and its versions go together or not at all
 ('fam-off', 'J', JOB, "FROM PENUMBRA_FILES w WHERE w.ID <> f.ID", "FROM PENUMBRA_FILES w WHERE 1 = 0 AND w.ID <> f.ID"),
 ('fam-no-hold', 'J', JOB, "(w.HOLD_AT IS NOT NULL OR w.RETAIN_UNTIL", "(w.RETAIN_UNTIL"),
 ('fam-no-keep', 'J', JOB, " OR w.RETAIN_UNTIL >= TO_DATE(:fam_today, 'YYYY-MM-DD')", " OR (1 = 0 AND w.RETAIN_UNTIL >= TO_DATE(:fam_today, 'YYYY-MM-DD'))"),
 ('fam-keep-last-day', 'J', JOB, "w.RETAIN_UNTIL >= TO_DATE(:fam_today", "w.RETAIN_UNTIL > TO_DATE(:fam_today"),
 ('fam-no-young', 'J', JOB, " OR w.DELETED_AT >= TO_TIMESTAMP(:fam_cut, 'YYYY-MM-DD HH24:MI:SS.FF6')", " OR (1 = 0 AND w.DELETED_AT >= TO_TIMESTAMP(:fam_cut, 'YYYY-MM-DD HH24:MI:SS.FF6'))"),
 ('fam-no-note', 'J', JOB, "WHERE k.ATTACH_FILE_ID = w.ID))", "WHERE 1 = 0 AND k.ATTACH_FILE_ID = w.ID))"),
 ('fam-first-alone', 'J', JOB, "(w.ID = NVL(f.VERSION_OF, f.ID) OR w.VERSION_OF = NVL(f.VERSION_OF, f.ID))", "(w.ID = NVL(f.VERSION_OF, f.ID))"),
 ('fam-delete-blind', 'J', JOB, "\"DELETE FROM PENUMBRA_FILES f WHERE f.ID IN (\" . implode(', ', $ph) . \") AND \" . files_purge_conditions()", "\"DELETE FROM PENUMBRA_FILES f WHERE f.ID IN (\" . implode(', ', $ph) . \") AND \" . files_purge_own() . \" AND :fam_cut IS NOT NULL AND :fam_today IS NOT NULL\""),
 ('fam-not-said', 'J', JOB, "$stats['family_past'] = isset($fam[0]['N']) ? (int)$fam[0]['N'] : 0;", "$stats['family_past'] = 0;"),
 ('lots-split', 'J', JOB, "($of !== $family && count($lots[$at]) >= $size)", "count($lots[$at]) >= $size"),
 ('list-by-id', 'J', JOB, "ORDER BY NVL(f.VERSION_OF, f.ID), f.ID FETCH", "ORDER BY f.ID FETCH"),
 ('list-end-splits', 'J', JOB, "if (count($lots) > 1) $due = array_slice(", "if (false) $due = array_slice("),
 # ...the guard: every file due; what it says, where, and until when
 ('guard-of-the-list', 'J', JOB, "$over = files_purge_guard($stats['due'], $stats['files']);", "$over = files_purge_guard(count($due), $stats['files']);"),
 ('guard-not-counted', 'J', JOB, "if ($stats['due'] >= 5000) {", "if (false) {"),
 ('guard-old-words', 'J', JOB, " It asks again each night.';", " Then run it with force if it is right.';"),
 ('anyway-not-in-the-figures', 'J', JOB, "                    $stats['run_anyway'] = true;\n", ""),
 ('anyway-not-logged', 'J', JOB, "                    files_purge_log('Run anyway: an administrator let it past its stop, ' . $stats['due'] . ' of ' . $stats['files'] . ' files at once.');\n", ""),
 ('anyway-of-any-run', 'J', JOB, "$past = $over && $stop && $stats['due'] <= $stop['n'];", "$past = $stop && $stats['due'] <= $stop['n'];"),
 ('anyway-stops-too', 'J', JOB, "if ($over && !$past) {", "if ($over) {"),
 # ...it answers one stop, for what that one said
 ('anyway-without-a-stop', 'J', JOB, "$past = $over && $stop && $stats['due'] <= $stop['n'];", "$past = $over && $opts['force'] && (!$stop || $stats['due'] <= $stop['n']);"),
 ('anyway-any-number', 'J', JOB, "$past = $over && $stop && $stats['due'] <= $stop['n'];", "$past = $over && $stop;"),
 ('anyway-by-this-hour', 'J', JOB, "                if ($stop && strcmp($stop['cut'], $b[':cut']) < 0) $b[':cut'] = $stop['cut'];\n", ""),
 ('anyway-by-this-day', 'J', JOB, "                if ($stop && strcmp($stop['today'], $b[':today']) < 0) $b[':today'] = $stop['today'];\n", ""),
 ('anyway-both-numbers', 'J', JOB, "($stop ? ' and more than the ' . $stop['n'] . ' it had stopped at before' : '')", "''"),
 ('anyway-old-words-stay', 'J', JOB, "                    if (!$opts['dry-run']) files_purge_checks(array());   // the stop's words", "                    // the stop's words"),
 ('anyway-breaks-off-unsaid', 'J', JOB, "            if ($stats['deleted']) $find[] = 'It broke off", "            if (false) $find[] = 'It broke off"),
 ('stop-not-kept', 'J', JOB, "files_purge_checks($find, $stopped);", "files_purge_checks($find);"),
 ('stop-any-record', 'J', JOB, "        if (!isset($s['n'], $s['cut'], $s['today']) || !preg_match('/^\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d\\.\\d{6}$/D', (string)$s['cut']) || ", "        if (!isset($s['n'], $s['cut'], $s['today']) || "),
 ('anyway-not-in-the-history', 'J', JOB, "(!empty($stats['run_anyway']) ? ", "(false ? "),
 ('guard-page-not-told', 'J', JOB, "                    $find[] = $said;\n", ""),
 ('guard-no-reports', 'J', JOB, "' file(s) due, ' . files_purge_mb($x['bytes']));", "' x');"),
 ('checks-not-cleared', 'J', JOB, "if (!$opts['dry-run']) files_purge_checks($find, $stopped);", "if (!$opts['dry-run'] && $find) files_purge_checks($find, $stopped);"),
 ('checks-stay-after-a-failure', 'J', JOB, "if (!$opts['dry-run']) files_purge_checks($find, $stopped);", "if (!$opts['dry-run'] && ($exit !== 1 || $find)) files_purge_checks($find, $stopped);"),
 ('checks-dry-run', 'J', JOB, "if (!$opts['dry-run']) files_purge_checks($find, $stopped);", "files_purge_checks($find, $stopped);"),
 ('left-not-said', 'J', JOB, "$stats['left_for_next_run'] = $stats['due'] - $seen;", "$stats['left_for_next_run'] = count($due) - $seen;"),
 # FH: the nightly totals' file, put aside
 ('aside-never', 'FH', FHL, "        if (!is_file($path)) return '';\n        for ($i = 0;", "        return '';\n        for ($i = 0;"),
 ('aside-over-another', 'FH', FHL, "        for ($n = 2; file_exists($to); $n++) $to = $path . '.bad-' . $day . '-' . $n;\n", ""),
 ('aside-any-json-is-fine', 'FH', FHL, "            if (is_array($d) && isset($d['days']) && is_array($d['days'])) return '';\n", "            if (is_array($d)) return '';\n"),
 ('aside-failed-goes-on', 'FH', FHL, "if (pnb_fh_daily_aside($path, $day) === null) {", "if (pnb_fh_daily_aside($path, $day) === false) {"),
 ('aside-said-one-night', 'FH', FHL, "strtotime($day . ' -6 days')", "strtotime($day)"),
 ('aside-said-for-ever', 'FH', FHL, " && strcmp($m[1], $from) >= 0) {", ") {"),
 ('aside-not-said-without-totals', 'FH', FHL, "$e->getMessage()), 0, 200)) + $aside();", "$e->getMessage()), 0, 200));"),
 ('aside-not-said-without-store', 'FH', FHL, "'no file store on this server') + $aside();", "'no file store on this server');"),
 ('aside-page-not-told', 'FH', JOB, " $find[] = $fh['warn']; }", " }"),
 # ...the card's words
 ('card-one-keep-their', 'FH', FHL, "($t['copies'] === 1 ? ' keeps its' : ' keep their')", "' keep their'"),
 ('card-no-keep-period', 'FH', FHL, "removes it: after 30 days, or at the end of its keep period when that is later. One on hold stays.", "empties it after 30 days."),
 ('card-first-million', 'FH', FHL, "in part: very long, or not readable to the end)", "in part: the first million characters)"),
 # V: the expiry emails - the files a night tells of
 ('x-one-read', 'V', EXP, "} while (count($rows) >= FILES_EXPIRY_MAX_FILES);", "} while (false);"),
 ('x-limit-on-the-due', 'V', EXP, "if ($m !== '') $dueBy[$rid][$fid]", "if ($m !== '' && array_sum(array_map('count', $dueBy)) < FILES_EXPIRY_MAX_FILES) $dueBy[$rid][$fid]"),
 ('x-by-report', 'V', EXP, "return strcmp($x[0], $y[0]) ?: ($x[1]", "return ($x[1]"),
 ('x-latest-first', 'V', EXP, "return strcmp($x[0], $y[0]) ?: (", "return strcmp($y[0], $x[0]) ?: ("),
 ('x-one-less', 'V', EXP, "$wait = array_slice($all, $max, null, true);", "$wait = array_slice($all, $max - 1, null, true);"),
 ('x-kinds-together', 'V', EXP, "if (($f['mark'] === 'k') === $kept) $all[", "if (true) $all["),
 ('x-empty-email', 'V', EXP, "if ($files) $plan[$rid]['mails'][$i]['files'] = $files; else unset($plan[$rid]['mails'][$i]);", "$plan[$rid]['mails'][$i]['files'] = $files;"),
 ('x-empty-report', 'V', EXP, "            if (!$plan[$rid]['mails']) unset($plan[$rid]);\n", ""),
 ('x-no-limit', 'V', EXP, "foreach (array('files_more' => false, 'kfiles_more' => true) as $k => $kept)", "foreach (array('kfiles_more' => true) as $k => $kept)"),
 ('x-keep-no-limit', 'V', EXP, "foreach (array('files_more' => false, 'kfiles_more' => true) as $k => $kept)", "foreach (array('files_more' => false) as $k => $kept)"),
 ('x-more-unseen', 'V', EXP, "$out[$k] = (bool)$left;", "$out[$k] = false;"),
 ('x-waiting-not-said', 'V', EXP, "$out['rows'][$rowOf[$rid]]['note'] = $n . ' file(s) wait for the next nights'; ", ""),
 ('x-waiting-counted-as-told', 'V', EXP, "($res ? $res['due'] - $res['waiting'] : 0)", "($res ? $res['due'] : 0)"),
 ('x-more-though-stopped', 'V', EXP, " && !$res['guard']) {   // stopped by the guard", ") {   // stopped by the guard"),
 ('x-more-page-not-told', 'V', EXP, "                    $find[] = $more;\n", ""),
 ('x-more-not-in-last-line', 'V', EXP, " . ($more !== '' ? ' ' . $more : ''));", ");"),
 ('x-guard-old-words', 'V', EXP, " sends them. It asks again each night.'", " sends them. Then run it with force if it is right.'"),
 ('x-anyway-not-in-the-figures', 'V', EXP, "        if ($past !== '') $stats['run_anyway'] = true;\n", ""),
 ('x-anyway-not-logged', 'V', EXP, "                    files_expiry_log('Run anyway: an administrator let it past its stop, ' . $res['planned'] . ' emails at once.');\n", ""),
 ('x-anyway-without-a-stop', 'V', EXP, "max(FILES_EXPIRY_MAX_MAILS, isset($opts['upto']) ? (int)$opts['upto'] : 0)", "max(FILES_EXPIRY_MAX_MAILS, isset($opts['upto']) ? ((int)$opts['upto'] ?: 9999) : 0)"),
 ('x-anyway-any-number', 'V', EXP, "if ($opts['force']) $upto = files_expiry_stop();", "if ($opts['force']) $upto = files_expiry_stop() ? 9999 : 0;"),
 ('x-anyway-both-numbers', 'V', EXP, "($upto > FILES_EXPIRY_MAX_MAILS ? ', and more than the ' . $upto . ' it had stopped at before' : '')", "''"),
 ('x-anyway-old-words-stay', 'V', EXP, "        if ($out['mails'] > FILES_EXPIRY_MAX_MAILS) files_expiry_checks(array());   // (2026", "        // (2026"),
 ('x-stop-not-kept', 'V', EXP, "files_expiry_checks($find, $stopped);", "files_expiry_checks($find);"),
 # ...its time
 ('x-no-time-limit', 'V', EXP, "            if (microtime(true) - $t0 >= $secs) {   // (2026", "            if (false) {   // (2026"),
 ('x-late-is-no-file', 'V', EXP, "$out['late_mails'] += count($p['mails']); $out['waiting'] += count($files); ", "$out['late_mails'] += count($p['mails']); "),
 ('x-late-mails-uncounted', 'V', EXP, "$out['late_mails'] += count($p['mails']); ", ""),
 ('x-late-stop-unsaid', 'V', EXP, "($res['late_mails'] > FILES_EXPIRY_MAX_MAILS ? 'That is", "(false ? 'That is"),
 ('x-late-files-twice', 'V', EXP, "foreach ($m['files'] as $f) $files[$f['fid']] = true; }\n                $out['late']++;", "foreach ($m['files'] as $f) $files[] = true; }\n                $out['late']++;"),
 ('x-late-counted-as-mailed', 'V', EXP, " $out['waiting'] += count($files); $out['mails'] -= count($p['mails']);", " $out['waiting'] += count($files);"),
 ('x-late-not-in-its-row', 'V', EXP, "                $out['rows'][$p['row']]['note'] = 'out of time: waits for the next night'; ", "                "),
 ('x-late-page-not-told', 'V', EXP, "                    $find[] = $late;\n", ""),
 ('x-dead-server-tries-all', 'V', EXP, "if (!$sentHere && microtime(true) - $t0 >= $secs) break;", ""),
 ('x-anyway-not-in-the-history', 'V', EXP, "' emails at once)' : '') . $past);", "' emails at once)' : ''));"),
 ('x-guard-page-not-told', 'V', EXP, "                    $find[] = $said;\n", ""),
 ('x-checks-not-cleared', 'V', EXP, "if (!$opts['dry-run']) files_expiry_checks($find, $stopped);", "if (!$opts['dry-run'] && $find) files_expiry_checks($find, $stopped);"),
 ('x-checks-dry-run', 'V', EXP, "if (!$opts['dry-run']) files_expiry_checks($find, $stopped);", "files_expiry_checks($find, $stopped);"),
 # ...its words by the day
 ('x-today-has-expired', 'V', EXP, "if (strcmp($f['exp'], $today) < 0) $past++; }", "$past++; }"),
 ('x-line-has-expired', 'V', EXP, "(strcmp($f['exp'], $today) < 0 ? 'Expired' : 'Expires today')", "'Expired'"),
 ('x-foot-old', 'V', EXP, "A new version, or a changed expiry date, is told of again by its own date.'", "A new version of the file, or a new expiry date, ends these notices for it.'"),
 # the stylesheet: the card's small tables
 ('css-no-rule', 'client', CSS, RULE, ""),
 ('css-not-important', 'client', CSS, RULE, RULE.replace(' !important', '')),
]
only = args

def text(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def cut(section):   # what comes before the first section, the functions of the others, this section, the end
    ls = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    heads = [(i, m.group(1)) for i, m in ((i, re.match(r'// =+ ([A-Z]{1,2}): ', l)) for i, l in enumerate(ls)) if m]
    tail = next(i for i, l in enumerate(ls) if l.startswith('// ---- what PHP said along the way'))
    out = ls[:heads[0][0]]
    for k, (i, n) in enumerate(heads):
        sec = ls[i:heads[k + 1][0] if k + 1 < len(heads) else tail]
        if n == section: out += sec; continue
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

def judge(section, d):   # -> verdict, the checks that failed
    if section == 'client':
        p = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_fh.py'), '--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
        good = re.search(r'TOTAL pass=\d+ fail=\d+', p.stdout)
    else:
        os.makedirs(os.path.join(d, 't', 'jfiles')); os.makedirs(os.path.join(d, 'tmp'))
        t = os.path.join(d, 't', 'jfiles', 'test_jfiles.php'); open(t, 'w', encoding='utf-8', newline='\n').write(cut(section))
        env = dict(os.environ); env['TEMP'] = env['TMP'] = os.path.join(d, 'tmp')
        p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', t, d],
                           capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=env)
        good = True
    out = p.stdout.strip().splitlines()
    last = out[-1] if out else ''
    fails = [l.split()[1] for l in out if l.startswith('FAIL ')]
    if not good or last not in ('RESULT: RED', 'RESULT: GREEN'): return 'CRASHED', fails + [last[:160]]   # the check must fail, not stop the suite
    return ('KILLED' if last == 'RESULT: RED' else 'SURVIVED'), fails

def copy_app(section):
    d = tempfile.mkdtemp(prefix='pnbfsjobsmut-')
    if section == 'client':
        os.makedirs(os.path.join(d, 'css'))
        for f in ('health.php', FHL, CSS): shutil.copy(os.path.join(SRC, f), os.path.join(d, f))
    else:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
    return d

def one(m):
    name, section, fn, old, new = m
    s = text(fn)
    c = s.count(old)
    if c != 1: return name, 'ANCHOR %d' % c, 0, []
    t0 = time.time(); d = copy_app(section)
    try:
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        v, fails = judge(section, d)
        return name, v, time.time() - t0, fails
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    if '--anchors' in only:   # only check each mutant's text is there, once
        bad = [(m[0], text(m[2]).count(m[3])) for m in M if text(m[2]).count(m[3]) != 1]
        for b in bad: print('%-30s ANCHOR %d' % b)
        print('anchors: %d of %d bad' % (len(bad), len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    for section in sorted(set(m[1] for m in todo)):
        d = copy_app(section)
        try: v, fails = judge(section, d)
        finally: shutil.rmtree(d, ignore_errors=True)
        if v != 'SURVIVED':
            print('CONTROL ' + section + ' is not GREEN (' + v + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
            sys.exit(2)
        print('control ' + section + ' GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, v, secs, fails in ex.map(one, todo):
            res.append(v); print('%-30s %-10s %3ds  %s' % (name, v, secs, ' '.join(fails[:6])), flush=True)
    print('DONE', res.count('KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(v == 'KILLED' for v in res) else 1)
