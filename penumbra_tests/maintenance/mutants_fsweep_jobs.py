# fsweep (2026-12-23): each mutant breaks one rule the sweep put right in the maintenance framework and on its card - a run
# the runner dies in shown as one that never finished, a job set after 23:50 run, the clean-up's label, the count of the
# latest runs, "Run anyway" - and test_maintenance.php must go RED on every one.
#   py -3 mutants_fsweep_jobs.py [--app <app dir>] [--lanes N] [--anchors] [name ...]      (no --app: live).
#   Each mutant's copy goes in a temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or
#   nothing is judged. (run.ps1 -Mutant has the framework's own four.)
import glob, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
SRC = os.path.abspath(SRC)
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
PM, PH, HP = 'penumbra_maintenance.php', 'penumbra_health.php', 'health.php'
AGE = "if (time() - (int)$r['started_at'] < PENUMBRA_MAINT_STOPPED_MIN * 60) return null;"
M = [
 # a run the runner dies in
 ('start-not-written', PM, "            penumbra_maintenance_result_write($name, $stateDir, $res);   // (2026-12-23, fsweep) before the job", "            // before the job"),
 ('start-forgotten-at-the-end', PM, "            $res['finished'] = date('Y-m-d H:i:s');\n", "            $res['finished'] = date('Y-m-d H:i:s'); unset($res['started']);\n"),
 ('stopped-at-once', PM, AGE, ""),
 ('stopped-never', PM, AGE, "return null;"),
 ('stopped-after-an-hour', PM, "define('PENUMBRA_MAINT_STOPPED_MIN', 15);", "define('PENUMBRA_MAINT_STOPPED_MIN', 60);"),
 ('stopped-is-ok', PM, "'exit' => null, 'secs' => null, 'error' => 'never finished', 'reason'", "'exit' => 0, 'secs' => null, 'error' => null, 'reason'"),
 ('stopped-no-date', PM, "(substr($at, 0, 10) === date('Y-m-d') ? substr($at, 11, 5) : substr($at, 0, 16))", "substr($at, 11, 5)"),
 ('half-a-record', PM, "&& isset($r['started'], $r['started_at'])) {", "&& isset($r['started'])) {"),
 # a time after 23:50
 ('late-as-set', PM, "if (strcmp($hm, min($cfgTime, '23:50')) < 0) {", "if (strcmp($hm, $cfgTime) < 0) {"),
 ('late-from-23-45', PM, "min($cfgTime, '23:50')", "min($cfgTime, '23:45')"),
 # the clean-up's label
 ('label-held-alone', PM, "never one on hold or in its keep period", "never a held file"),
 # the latest runs, counted
 ('runs-not-counted', PH, "        if ($out['total'] >= (int)$limit) {", "        if (false) {"),
 ('runs-always-counted', PH, "        if ($out['total'] >= (int)$limit) {", "        if (true) {"),
 ('runs-count-failure-loses-list', PH, "            } catch (Throwable $e) { /* the runs are shown all the same */ }", "            } catch (Throwable $e) { $out['rows'] = array(); }"),
 ('runs-words-as-before', HP, "$mLat = $mAll > count($mRows) ?", "$mLat = false ?"),
 ('runs-words-uncounted', HP, "(array_key_exists('total', $mRuns) && $mRuns['total'] === null ? ", "(false ? "),
 ('runs-words-always', HP, "$mLat = $mAll > count($mRows) ?", "$mLat = $mAll ?"),
 # "Run anyway": a journal-file job that stopped on purpose, let past its stop once
 ('any-every-request', PM, "if (strtolower(trim((string)@file_get_contents($p, false, null, 0, 16))) !== 'force') return 'run';", ""),
 ('any-word-begins', PM, "if (strtolower(trim((string)@file_get_contents($p, false, null, 0, 16))) !== 'force') return 'run';", "if (stripos((string)@file_get_contents($p, false, null, 0, 16), 'force') !== 0) return 'run';"),
 ('any-for-ever', PM, "return $at && time() - $at < PENUMBRA_MAINT_FORCE_MIN * 60 ? 'force' : 'run';", "return 'force';"),
 ('any-asked-of-all', PM, "    if ($p === null || empty($jobs[$name]['force'])) return false;", "    if ($p === null) return false;"),
 ('any-let-all-past', PM, "if ($ask === 'force' && !empty($job['force']) && ", "if ($ask === 'force' && "),
 ('any-not-passed-on', PM, "                $opts['force'] = true;\n", ""),
 ('any-stuck-every-cycle', PM, " && penumbra_maintenance_request_read($name, $stateDir) === '') {\n                $opts", ") {\n                $opts"),
 ('any-as-the-cycle-began', PM, "            $ask = penumbra_maintenance_request_read($name, $stateDir);\n            if ($ask === '' && strpos", "            $ask = isset($ctl['forced'][$name]) ? 'force' : 'run';\n            if ($ask === '' && strpos"),
 ('any-withdrawn-runs', PM, "            if ($ask === '' && strpos($why, 'requested via ') === 0) {", "            if (false) {"),
 ('any-withdrawn-stops-the-schedule', PM, "            if ($ask === '' && strpos($why, 'requested via ') === 0) {", "            if ($ask === '' && !empty($ctl['requested'][$name])) {"),
 ('any-not-said', PM, "                $why .= ', run anyway';\n", ""),
 ('any-after-any-failure', PM, "isset($result['exit']) && (int)$result['exit'] === 2;", "isset($result['exit']) && (int)$result['exit'] !== 0;"),
 ('any-for-every-job', PM, "    return !empty($job['force']) && is_array($result)", "    return is_array($result)"),
 ('any-one-job-only', PM, "            'audit_action' => 'FILES_EXPIRY',\n            'force'        => true,\n", "            'audit_action' => 'FILES_EXPIRY',\n"),
 ('any-not-marked', PM, "        if ($ask === 'force') $out['forced'][$name] = true;\n", ""),
 ('any-page-not-asked', HP, "        if (!penumbra_maintenance_can_force($jJobs[$jName], $jLast)) {", "        if (false) {"),
 ('any-whichever-stop', HP, "        if (!isset($_POST['at']) || (string)$_POST['at'] !== $jLast['finished']) {", "        if (false) {"),
 ('any-stop-not-said', HP, "        if (!isset($_POST['at']) || (string)$_POST['at'] !== $jLast['finished']) {", "        if (!empty($_POST['at']) && (string)$_POST['at'] !== $jLast['finished']) {"),
 ('any-page-has-no-stop', HP, " data-at=\"<?php echo pnb_h($mRes['finished']); ?>\"", ""),
 ('stop-not-written', PM, " + ($stop ? array('stop' => $stop) : array())", ""),
 ('stop-not-read', PM, " + (isset($r['stop']) && is_array($r['stop']) ? array('stop' => $r['stop']) : array())", ""),
 ('stop-read-as-it-is', PM, " + (isset($r['stop']) && is_array($r['stop']) ? array('stop' => $r['stop']) : array())", " + (isset($r['stop']) ? array('stop' => $r['stop']) : array())"),
 ('any-written-as-run-now', HP, "    if (!($jForce ? penumbra_maintenance_request_force($jName) : penumbra_maintenance_flag_set($jName, $jKind, $jOn))) {", "    if (!penumbra_maintenance_flag_set($jName, $jKind, $jOn)) {"),
 ('any-history-as-run-now', HP, "'MAINT_JOB_ANYWAY',  'run anyway", "'MAINT_JOB_REQUEST',  'run anyway"),
 ('any-history-no-reason', HP, " . \")\" . $jSaid);", " . \")\");"),
 ('any-withdraw-always-ok', HP, "    if ($jDo === 'cancel_request' && penumbra_maintenance_request_read($jName) === '') {", "    if (false) {"),
 ('any-button-always', HP, "if (!empty($mj['can_force']) && empty($mj['requested'])) { ?>", "if (empty($mj['requested'])) { ?>"),
 ('any-button-while-it-waits', HP, "if (!empty($mj['can_force']) && empty($mj['requested'])) { ?>", "if (!empty($mj['can_force'])) { ?>"),
 ('any-button-asks-nothing', HP, " data-sure=\"Sure? Press again\"", ""),
 ('any-row-says-runs', HP, "!empty($mj['forced']) ? 'runs anyway on the next cycle' : ", ""),
 ('any-not-listed', PH, "'MAINT_JOB_REQUEST', 'MAINT_JOB_ANYWAY', ", "'MAINT_JOB_REQUEST', "),
]
only = args
def text(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbfsmaintmut-')
    for f in glob.glob(os.path.join(glob.escape(SRC), '*.php')): shutil.copy(f, d)
    return d
def judge(d):
    env = dict(os.environ); env['TEMP'] = env['TMP'] = os.path.join(d, 'tmp'); os.makedirs(env['TMP'])
    p = subprocess.run([PHP, '-n', os.path.join(HERE, 'test_maintenance.php'), os.path.join(d, PM), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300, env=env)
    out = p.stdout.strip().splitlines(); last = out[-1] if out else ''
    fails = [l.split(':')[0][7:47] for l in out if l.startswith('  FAIL ')]
    return {'RESULT: RED': 'KILLED', 'RESULT: GREEN': 'SURVIVED'}.get(last, 'CRASHED'), fails + ([] if last.startswith('RESULT') else [last[:160]])
def one(m):
    name, fn, old, new = m
    s = text(fn); c = s.count(old)
    if c != 1: return name, 'ANCHOR %d' % c, 0, []
    t0 = time.time(); d = copy_app()
    try:
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        v, fails = judge(d)
        return name, v, time.time() - t0, fails
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    if '--anchors' in only:
        bad = [(m[0], text(m[1]).count(m[2])) for m in M if text(m[1]).count(m[2]) != 1]
        for b in bad: print('%-30s ANCHOR %d' % b)
        print('anchors: %d of %d bad' % (len(bad), len(M)))
        sys.exit(1 if bad else 0)
    d = copy_app()
    try: v, fails = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if v != 'SURVIVED':
        print('CONTROL is not GREEN (' + v + '): ' + ' | '.join(fails[:10]) + ' - nothing judged'); sys.exit(2)
    print('control GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, v, secs, fails in ex.map(one, [m for m in M if not only or m[0] in only]):
            res.append(v); print('%-30s %-10s %3ds  %s' % (name, v, secs, ' | '.join(fails[:6])), flush=True)
    print('DONE', res.count('KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(v == 'KILLED' for v in res) else 1)
