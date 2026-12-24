<?php
/**
 * maintenance - pins the PURE half of Penumbra's self-maintenance framework
 * (penumbra_maintenance.php): the job registry, the once-a-day launch decision,
 * the per-cycle plan (schedule + daily markers + run-now requests), and the
 * detached launch command. penumbra_maintenance_tick() is the runner's I/O and
 * is exercised by watching a live cycle, not here.
 *
 *   php -n test_maintenance.php <path-to-penumbra_maintenance.php>
 *
 * Requires the SHIPPED file straight from the app folder - never a copy.
 * Tail must read "PASS: N   FAIL: 0" then "RESULT: GREEN".
 */
$lib = isset($argv[1]) ? $argv[1] : '';
// The app folder holding the job files (a mutant run hands a temp copy of the
// framework as $lib, so the job files cannot be found next to it).
$app = isset($argv[2]) && $argv[2] !== '' ? rtrim($argv[2], '/\\') : dirname($lib);
if (!is_file($lib)) { echo "library not found: $lib\n"; echo "RESULT: RED\n"; return; }
require $lib;

$PASS = 0; $FAIL = 0;
function ok($cond, $label) {
    global $PASS, $FAIL;
    if ($cond) { $PASS++; echo "  ok   $label\n"; }
    else       { $FAIL++; echo "  FAIL $label\n"; }
}
function eq($got, $want, $label) {
    global $PASS, $FAIL;
    if ($got === $want) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label\n       want: " . var_export($want, true) . "\n       got:  " . var_export($got, true) . "\n"; }
}

// --------------------------------------------------------------- 1. registry
echo "1. registry\n";
$jobs = penumbra_maintenance_jobs();
ok(isset($jobs['people_sync']), 'people_sync is registered');
eq($jobs['people_sync']['file'], 'people_sync_job.php', 'its job file is people_sync_job.php');
eq($jobs['people_sync']['function'], 'people_sync_run', 'its entry point is people_sync_run()');
$bad = array();
foreach ($jobs as $n => $j) {
    if (!preg_match('/^[a-z][a-z0-9_]{0,40}$/', (string)$n)) $bad[] = "$n: name";
    if (empty($j['file']) || !preg_match('/^[A-Za-z0-9_]+\.php$/', $j['file'])) $bad[] = "$n: file must be a bare .php in the app folder";
    if (empty($j['function']) || !preg_match('/^[a-z][a-z0-9_]*$/', $j['function'])) $bad[] = "$n: function must be a plain identifier";
    if (empty($j['label'])) $bad[] = "$n: label";
    if (empty($j['log_prefix']) || !preg_match('/^[a-z0-9_]+_$/', $j['log_prefix'])) $bad[] = "$n: log_prefix (the admin tool finds log/<prefix><date>.log by it)";
    if (empty($j['audit_action']) || !preg_match('/^[A-Z][A-Z0-9_]+$/', $j['audit_action'])) $bad[] = "$n: audit_action (the admin tool finds run history by it)";
}
eq($bad, array(), 'every job has a marker-safe name, a bare .php file (no path), a plain function name, a label, a log prefix and an audit action');
// The job file must only DECLARE: the runner require_once's it inside the tick,
// so anything that executed on include would run inside the runner's cycle.
// Proven behaviourally: include it here and expect no output and no new globals.
$jobFile = $app . DIRECTORY_SEPARATOR . $jobs['people_sync']['file'];
ok(is_file($jobFile), 'the people_sync job file exists in the app folder');
$jobCode = is_file($jobFile) ? php_strip_whitespace($jobFile) : '';   // comments removed: the docs mention exit() and popen()
ok(preg_match('/(?<![\$\w])exit\s*[;(]/', $jobCode) === 0 && preg_match('/(?<![\$\w])die\s*[;(]/', $jobCode) === 0, 'it never calls exit()/die() (that would end the runner mid-cycle; a $exit variable is fine)');
ok(preg_match('/\b(define|ini_set|register_shutdown_function|set_time_limit)\s*\(/', $jobCode) === 0, 'it never redefines process-wide state (define/ini_set/shutdown handler/time limit)');
$globalsBefore = array_keys($GLOBALS);
ob_start();
if (is_file($jobFile)) require $jobFile;
$includeOutput = ob_get_clean();
$newGlobals = array_values(array_diff(array_keys($GLOBALS), $globalsBefore, array('globalsBefore', 'includeOutput')));   // the test's own two locals
eq($includeOutput, '', 'including it prints nothing');
eq($newGlobals, array(), 'including it creates no globals');
ok(function_exists('people_sync_run'), 'and afterwards people_sync_run() is declared');
eq($jobs['people_sync']['log_prefix'], 'people_sync_', 'people_sync logs to log/people_sync_<date>.log (what people_sync.php actually writes)');
eq($jobs['people_sync']['audit_action'], 'PEOPLE_SYNC', 'people_sync audits as PEOPLE_SYNC (what people_sync.php actually writes)');

// ------------------------------------------------------------------ 2. due()
echo "2. due()\n";
eq(penumbra_maintenance_due('05:30', '2026-09-23 05:25', '2026-09-22')['due'], false, 'five minutes early: not due');
eq(penumbra_maintenance_due('05:30', '2026-09-23 05:30', '2026-09-22')['due'], true, 'at the configured minute: due');
eq(penumbra_maintenance_due('05:30', '2026-09-23 05:34', '2026-09-22')['due'], true, 'the next tick after the time: due');
eq(penumbra_maintenance_due('05:30', '2026-09-23 13:00', '')['due'], true, 'never launched (no marker), afternoon: due (a fresh deploy runs on its next cycle)');
eq(penumbra_maintenance_due('05:30', '2026-09-23 05:35', '2026-09-23')['due'], false, 'already launched today: not due again');
eq(penumbra_maintenance_due('05:30', '2026-09-23 23:59', '2026-09-23')['due'], false, 'still not due later the same day (one attempt per day, no retry)');
eq(penumbra_maintenance_due('05:30', '2026-09-24 05:30', '2026-09-23')['due'], true, 'the following morning: due again');
eq(penumbra_maintenance_due('00:00', '2026-09-23 00:00', '2026-09-22')['due'], true, 'midnight is a valid time');
eq(penumbra_maintenance_due('23:59', '2026-09-23 23:59', '')['due'], true, 'last minute of the day is a valid time');
foreach (array('', '5:30', '25:00', '05:60', '0530', 'noon') as $badT) {
    $r = penumbra_maintenance_due($badT, '2026-09-23 13:00', '');
    ok($r['due'] === false && strpos($r['reason'], 'not HH:MM') !== false, "time '$badT' is rejected (job off), with a reason");
}
$r = penumbra_maintenance_due('05:30', 'yesterday', '');
ok($r['due'] === false && strpos($r['reason'], 'clock') !== false, 'a malformed clock string never launches');
eq(penumbra_maintenance_due('05:30', '2026-09-23 13:00', 'garbage')['due'], true, 'a garbage marker counts as "not today" (launches, then overwrites it)');
eq(penumbra_maintenance_due(' 05:30 ', '2026-09-23 13:00', " 2026-09-23\n")['due'], false, 'config and marker are trimmed');
ok(strpos(penumbra_maintenance_due('05:30', '2026-09-23 05:25', '')['reason'], 'before 05:30') === 0, 'the reason names the configured time');

// ----------------------------------------------------------------- 3. plan()
echo "3. plan()\n";
$reg = array(
    'people_sync' => array('file' => 'people_sync_job.php', 'function' => 'people_sync_run', 'label' => 'directory', 'log_prefix' => 'people_sync_', 'audit_action' => 'PEOPLE_SYNC'),
    'audit_prune' => array('file' => 'audit_prune_job.php', 'function' => 'audit_prune_run', 'label' => 'prune',     'log_prefix' => 'audit_prune_', 'audit_action' => 'AUDIT_PRUNE'),
);
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 05:35', array(), array(), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'a scheduled job past its time with no marker launches');
eq($p['unknown'], array(), '...and nothing is unknown');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 05:35', array('people_sync' => '2026-09-23'), array(), $reg);
eq($p['launch'], array(), 'already launched today: nothing launches');
ok(isset($p['idle']['people_sync']) && strpos($p['idle']['people_sync'], 'already') !== false, 'it is reported idle with the reason');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30', 'audit_prune' => '02:00'), '2026-09-23 05:35', array('audit_prune' => '2026-09-23'), array(), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'two jobs, one already done today: only the other launches');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30', 'audit_prune' => '02:00'), '2026-09-23 05:35', array(), array(), $reg);
eq(array_keys($p['launch']), array('people_sync', 'audit_prune'), 'two jobs both due: both launch, in config order');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30', 'audit_prune' => '02:00'), '2026-09-23 01:00', array(), array(), $reg);
eq($p['launch'], array(), 'before both times: nothing');
eq(count($p['idle']), 2, 'both reported idle');
$p = penumbra_maintenance_plan(array('people_sync' => ''), '2026-09-23 13:00', array(), array(), $reg);
eq($p['launch'], array(), "an empty time is 'off'");
ok(strpos($p['idle']['people_sync'], 'off') !== false, 'and says so');
foreach (array(null, '', '05:30', 5, false) as $notArr) {
    $p = penumbra_maintenance_plan($notArr, '2026-09-23 13:00', array(), array(), $reg);
    eq($p, array('launch' => array(), 'unknown' => array(), 'idle' => array()), 'non-array config ' . var_export($notArr, true) . ' = nothing scheduled, nothing reported');
}
$p = penumbra_maintenance_plan(array('rm_rf' => '05:30'), '2026-09-23 13:00', array(), array(), $reg);
eq($p['launch'], array(), 'an unregistered name NEVER launches, whatever config says');
ok(isset($p['unknown']['rm_rf']) && strpos($p['unknown']['rm_rf'], 'people_sync, audit_prune') !== false, 'it is reported unknown, naming the registry');
$p = penumbra_maintenance_plan(array('rm_rf' => '05:30'), '2026-09-23 13:00', array('rm_rf' => '2026-09-23'), array(), $reg);
eq($p['unknown'], array(), 'the unknown-name notice is once a day: silent when its marker is today');
ok(isset($p['idle']['rm_rf']), '...but still accounted for as idle');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 04:00', array(), array('people_sync' => true), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'a run-now request launches BEFORE the scheduled time');
ok(strpos($p['launch']['people_sync'], 'request') !== false, 'and the reason says it was requested');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 13:00', array('people_sync' => '2026-09-23'), array('people_sync' => true), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'a request launches again even though today already ran');
$p = penumbra_maintenance_plan(array(), '2026-09-23 13:00', array(), array('audit_prune' => true), $reg);
eq(array_keys($p['launch']), array('audit_prune'), 'a request for a registered but UNscheduled job still launches');
$p = penumbra_maintenance_plan(array('audit_prune' => ''), '2026-09-23 13:00', array(), array('audit_prune' => true), $reg);
eq(array_keys($p['launch']), array('audit_prune'), 'a request beats an empty (off) time');
eq($p['idle'], array(), 'and it is no longer listed idle');
$p = penumbra_maintenance_plan(array(), '2026-09-23 13:00', array(), array('rm_rf' => true), $reg);
eq($p['launch'], array(), 'a request for an unregistered name is ignored');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 13:00', array(), array('people_sync' => false), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'a false request entry is just "no request" (the schedule still applies)');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), 'garbage', array(), array('people_sync' => true), $reg);
eq($p, array('launch' => array(), 'unknown' => array(), 'idle' => array()), 'a malformed clock launches nothing, not even a request');
$p = penumbra_maintenance_plan(array(' people_sync ' => '05:30'), '2026-09-23 13:00', array(), array(), $reg);
eq(array_keys($p['launch']), array('people_sync'), 'config names are trimmed');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 13:00', array());
ok(isset($p['launch']['people_sync']), 'the default registry is used when none is injected');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 13:00', array(), array(), $reg, array('people_sync' => true));
eq($p['launch'], array(), 'a paused job does not launch on schedule');
ok(isset($p['idle']['people_sync']) && strpos($p['idle']['people_sync'], 'paused') === 0, 'and is reported idle as paused');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30'), '2026-09-23 13:00', array(), array('people_sync' => true), $reg, array('people_sync' => true));
eq(array_keys($p['launch']), array('people_sync'), 'a run-now request beats a pause (an explicit ask)');
$p = penumbra_maintenance_plan(array('people_sync' => '05:30', 'audit_prune' => '02:00'), '2026-09-23 13:00', array(), array(), $reg, array('audit_prune' => true));
eq(array_keys($p['launch']), array('people_sync'), 'pausing one job leaves the other on schedule');

// ---------------------------------------------------- 3b. control files
echo "3b. control files (state dir, flag rule, status for the admin tool)\n";
ok(penumbra_maintenance_safe_name('people_sync') && !penumbra_maintenance_safe_name('../x') && !penumbra_maintenance_safe_name('People') && !penumbra_maintenance_safe_name(''), 'only lower-case identifiers make a file name');
$DS = DIRECTORY_SEPARATOR;
eq(penumbra_maintenance_control_path('people_sync', 'request', 'D:\\state\\'), 'D:\\state' . $DS . 'maint_people_sync.request', 'control path = <state dir>/maint_<job>.<kind>, trailing separator trimmed');
eq(penumbra_maintenance_control_path('people_sync', 'delete', 'D:\\state'), null, 'an unknown kind has no path');
eq(penumbra_maintenance_control_path('rm -rf', 'request', 'D:\\state'), null, 'an unsafe name has no path');
$GLOBALS['config'] = array('maintenance_state_dir' => 'X:\\override\\');
eq(penumbra_maintenance_state_dir(), 'X:\\override', "config 'maintenance_state_dir' overrides the default");
unset($GLOBALS['config']);
eq(penumbra_maintenance_state_dir(), penumbra_home() . '\\logs', 'the default is logs\ in penumbra_home() (the web-writable notice/health state folder), not the webroot log/');
eq(penumbra_maintenance_flag_from_content(null), false, 'no file = flag off');
eq(penumbra_maintenance_flag_from_content(''), true, 'an EMPTY file = flag on (touch keeps working)');
eq(penumbra_maintenance_flag_from_content("on\n"), true, '"on" = on');
eq(penumbra_maintenance_flag_from_content("off\n"), false, '"off" = off (the web worker cannot delete, it writes off)');
eq(penumbra_maintenance_flag_from_content("  OFF"), false, 'case and leading whitespace do not matter');
eq(penumbra_maintenance_flag_from_content('offline'), false, 'anything starting with off is off (the rule is the first three characters)');
eq(penumbra_maintenance_flag_from_content('2026-09-23'), true, 'a stray date is still on');
$ctl = array('last' => array('people_sync' => '2026-09-23'), 'requested' => array(), 'paused' => array());
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-23 14:40', $ctl, $reg);
eq(array_keys($st['jobs']), array('people_sync', 'audit_prune'), 'one status row per REGISTERED job, whether scheduled or not');
$ps = $st['jobs']['people_sync'];
eq(array($ps['scheduled'], $ps['time'], $ps['last'], $ps['requested'], $ps['paused'], $ps['will_run'], $ps['next']), array(true, '05:30', '2026-09-23', false, false, false, 'tomorrow'), 'scheduled job that already ran today: next = tomorrow');
ok(strpos($ps['reason'], 'already launched today') !== false, 'with the plan reason');
eq($st['jobs']['audit_prune']['next'], 'manual', 'an unscheduled registered job: manual only');
eq($st['jobs']['audit_prune']['scheduled'], false, '...and not scheduled');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-23 04:00', array('last' => array(), 'requested' => array(), 'paused' => array()), $reg);
eq($st['jobs']['people_sync']['next'], 'today', 'before the time, not run yet: today');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-23 06:00', array('last' => array(), 'requested' => array(), 'paused' => array()), $reg);
eq(array($st['jobs']['people_sync']['will_run'], $st['jobs']['people_sync']['next']), array(true, 'next_cycle'), 'past the time, not run yet: next cycle');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-23 04:00', array('last' => array(), 'requested' => array('people_sync' => true), 'paused' => array()), $reg);
eq(array($st['jobs']['people_sync']['requested'], $st['jobs']['people_sync']['next']), array(true, 'next_cycle'), 'a request shows as requested and next cycle');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-23 06:00', array('last' => array(), 'requested' => array(), 'paused' => array('people_sync' => true)), $reg);
eq(array($st['jobs']['people_sync']['paused'], $st['jobs']['people_sync']['next'], $st['jobs']['people_sync']['will_run']), array(true, 'paused', false), 'a paused job shows paused and will not run');
$st = penumbra_maintenance_status(array('people_sync' => '05:30', 'rm_rf' => '01:00'), '2026-09-23 06:00', array('last' => array(), 'requested' => array(), 'paused' => array()), $reg);
ok(isset($st['unknown']['rm_rf']) && !isset($st['jobs']['rm_rf']), 'an unknown config name is reported, never listed as a job');
$st = penumbra_maintenance_status(null, '2026-09-23 06:00', array(), $reg);
eq(count($st['jobs']), 2, 'no config and no controls at all still lists every registered job');

// ------------------------------------------------------------- 4. no spawn
echo "4. inline execution (the server's php.ini disables every spawn function)\n";
$fw = php_strip_whitespace($lib);   // comments removed: the header quotes the popen() error
ok(preg_match('/\b(popen|proc_open|exec|shell_exec|system|passthru)\s*\(/', $fw) === 0, 'the framework never calls a process-spawning function (all are in disable_functions on oitras)');
ok(strpos($fw, 'call_user_func($job[\'function\']') !== false, 'jobs run inline through their registered function');
ok(strpos($fw, "require_once \$file") !== false, 'the job file is loaded with require_once (a second run in one process does not redeclare)');

// ------------------------------------------------------- 5. run results
echo "5. run results (maint_<job>.result: written by the tick, read by the hub and the Jobs tool)\n";
$DS5 = DIRECTORY_SEPARATOR;
$st5 = sys_get_temp_dir() . $DS5 . 'pnb_maint_state_' . getmypid();
$ap5 = sys_get_temp_dir() . $DS5 . 'pnb_maint_app_' . getmypid();
@mkdir($st5, 0777, true); @mkdir($ap5, 0777, true);
eq(penumbra_maintenance_control_path('people_sync', 'result', $st5), $st5 . $DS5 . 'maint_people_sync.result', 'the result file sits beside the daily marker');
eq(penumbra_maintenance_result_read('people_sync', $st5), null, 'no file: no result');
ok(penumbra_maintenance_result_write('people_sync', $st5, array('finished' => '2026-09-24 05:31:07', 'exit' => 0, 'secs' => 17.24, 'error' => null, 'reason' => 'scheduled 05:30')), 'a result can be written');
$r5 = penumbra_maintenance_result_read('people_sync', $st5);
eq(array($r5['finished'], $r5['exit'], $r5['secs'], $r5['error'], $r5['reason'], $r5['label']), array('2026-09-24 05:31:07', 0, 17.24, null, 'scheduled 05:30', 'ok in 17.2 s'), 'and read back normalized, with its label');
eq(array(penumbra_maintenance_exit_label(0), penumbra_maintenance_exit_label(1), penumbra_maintenance_exit_label(2), penumbra_maintenance_exit_label(3), penumbra_maintenance_exit_label(7), penumbra_maintenance_exit_label(null)),
   array('ok', 'failed', 'skipped by a guard', 'locked (already running)', 'exit 7', 'threw'), 'the job contract: 0 ok, 1 failed, 2 guard, 3 locked, else raw, null threw');
eq(penumbra_maintenance_result_label(array('exit' => null, 'error' => 'boom', 'secs' => 0.26)), 'threw - boom in 0.3 s', 'an exception labels as threw with its message');
eq(penumbra_maintenance_result_label(array('exit' => 2)), 'skipped by a guard', 'no duration: no " in N s"');
file_put_contents(penumbra_maintenance_control_path('people_sync', 'result', $st5), 'not json at all');
eq(penumbra_maintenance_result_read('people_sync', $st5), null, 'garbage in the file reads as no result');
penumbra_maintenance_result_write('people_sync', $st5, array('finished' => '2026-09-24 05:31:07', 'exit' => 1, 'secs' => 2.0, 'error' => null, 'reason' => 'requested'));
$reg5 = array('people_sync' => $jobs['people_sync'], 'other_job' => $jobs['people_sync']);
$ctl5 = penumbra_maintenance_read_controls(array('people_sync' => '05:30'), $reg5, $st5);
eq(isset($ctl5['result']['people_sync']['exit']) ? $ctl5['result']['people_sync']['exit'] : 'missing', 1, 'read_controls carries the result');
eq(isset($ctl5['result']['other_job']), false, 'and nothing for a job without one');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-24 06:00', $ctl5, $reg5);
eq($st['jobs']['people_sync']['result']['label'], 'failed in 2 s', 'the status row carries it, labelled');
eq($st['jobs']['other_job']['result'], null, '...and null where there is none');
// the tick writes it: two fake jobs in a scratch app folder, through the registry seam
file_put_contents($ap5 . $DS5 . 'fake_job.php', '<?php function pnb_fake_job_run(array $o) { $GLOBALS["pnb_fake_ran"] = isset($GLOBALS["pnb_fake_ran"]) ? $GLOBALS["pnb_fake_ran"] + 1 : 1; return 2; }');
file_put_contents($ap5 . $DS5 . 'throw_job.php', '<?php function pnb_throw_job_run(array $o) { throw new RuntimeException("boom"); }');
$fake5 = array(
    'fake_job'  => array('file' => 'fake_job.php',  'function' => 'pnb_fake_job_run',  'label' => 'Fake',   'log_prefix' => 'fake_',  'audit_action' => 'FAKE'),
    'throw_job' => array('file' => 'throw_job.php', 'function' => 'pnb_throw_job_run', 'label' => 'Throws', 'log_prefix' => 'throw_', 'audit_action' => 'THROWS'),
);
$lines5 = array();
$log5 = function ($m) use (&$lines5) { $lines5[] = $m; };
$n5 = penumbra_maintenance_tick(array('fake_job' => '00:00', 'throw_job' => '00:00'), $ap5, $log5, $st5, $fake5);
eq($n5, 1, 'the tick counts the job that ran (the one that threw does not count)');
eq(isset($GLOBALS['pnb_fake_ran']) ? $GLOBALS['pnb_fake_ran'] : 0, 1, 'the fake job ran once, inline');
$r5 = penumbra_maintenance_result_read('fake_job', $st5);
ok(is_array($r5) && $r5['exit'] === 2 && $r5['error'] === null && $r5['reason'] !== '' && preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/', $r5['finished']) === 1 && strpos($r5['label'], 'skipped by a guard in ') === 0, 'its result: exit 2, a timestamp, a duration, the launch reason');
$r5 = penumbra_maintenance_result_read('throw_job', $st5);
ok(is_array($r5) && $r5['exit'] === null && $r5['error'] === 'boom' && strpos($r5['label'], 'threw - boom in ') === 0, 'the job that threw: no exit code, the message, labelled threw');
eq(trim((string)@file_get_contents(penumbra_maintenance_control_path('fake_job', 'last', $st5))), date('Y-m-d'), 'the daily marker was written first');
ok(count($lines5) === 4 && strpos($lines5[1], "'fake_job' finished with exit 2") !== false && strpos($lines5[3], "'throw_job' threw after") !== false, 'four log lines: running/finished, running/threw');
$n5 = penumbra_maintenance_tick(array('fake_job' => '00:00', 'throw_job' => '00:00'), $ap5, $log5, $st5, $fake5);
eq(array($n5, $GLOBALS['pnb_fake_ran']), array(0, 1), 'the same day again: nothing relaunches');
echo "5b. job checks (maint_<job>.checks: a job's own findings after a completed run, shown by the hub as warnings)\n";
eq(penumbra_maintenance_control_path('people_sync', 'checks', $st5), $st5 . $DS5 . 'maint_people_sync.checks', 'the checks file sits beside the result');
eq(penumbra_maintenance_checks_read('people_sync', $st5), null, 'no file: no checks');
ok(penumbra_maintenance_checks_write('people_sync', array('PI eligibility differs from PI_ELIGIBLE_PROFILES for 41 people', '   ', 'PI eligibility cross-check skipped: reference is 4 days old'), $st5), 'a job can write its findings');
$c5 = penumbra_maintenance_checks_read('people_sync', $st5);
eq($c5['warnings'], array('PI eligibility differs from PI_ELIGIBLE_PROFILES for 41 people', 'PI eligibility cross-check skipped: reference is 4 days old'), 'read back in order, blank findings dropped');
ok(preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/', $c5['at']) === 1, 'stamped with the time they were written');
$ctl5 = penumbra_maintenance_read_controls(array('people_sync' => '05:30'), $reg5, $st5);
eq(isset($ctl5['checks']['people_sync']['warnings']) ? count($ctl5['checks']['people_sync']['warnings']) : 'missing', 2, 'read_controls carries the checks');
eq(isset($ctl5['checks']['other_job']), false, 'and nothing for a job without any');
$st = penumbra_maintenance_status(array('people_sync' => '05:30'), '2026-09-24 06:00', $ctl5, $reg5);
eq($st['jobs']['people_sync']['checks']['warnings'][1], 'PI eligibility cross-check skipped: reference is 4 days old', 'the status row carries them');
eq($st['jobs']['other_job']['checks'], null, '...and null where there are none');
ok(penumbra_maintenance_checks_write('people_sync', array(), $st5), 'an all-clear run writes an empty list');
$c5 = penumbra_maintenance_checks_read('people_sync', $st5);
eq($c5['warnings'], array(), 'which clears the previous findings (a warning lives exactly as long as its condition)');
ok(penumbra_maintenance_checks_write('people_sync', array(str_repeat('x', 500)), $st5), 'a long finding can be written');
eq(strlen(penumbra_maintenance_checks_read('people_sync', $st5)['warnings'][0]), 400, 'and is capped at 400 characters');
file_put_contents(penumbra_maintenance_control_path('people_sync', 'checks', $st5), '{"at":"2026-09-24 05:31:07","warnings":["a","   ",5,"b"]}');
$c5 = penumbra_maintenance_checks_read('people_sync', $st5);
eq($c5['warnings'], array('a', 'b'), 'a hand-edited file: non-strings and blanks are dropped on read too');
ok(count(array_filter($c5['warnings'], 'is_string')) === count($c5['warnings']), 'the hub never sees a non-string finding');
file_put_contents(penumbra_maintenance_control_path('people_sync', 'checks', $st5), '{"warnings":"not a list"}');
eq(penumbra_maintenance_checks_read('people_sync', $st5), null, 'a malformed file reads as no checks');
file_put_contents(penumbra_maintenance_control_path('people_sync', 'checks', $st5), 'garbage');
eq(penumbra_maintenance_checks_read('people_sync', $st5), null, 'garbage reads as no checks');
// (2026-12-23, fsweep) what a run that stopped had measured, kept with its words and no longer than they are
penumbra_maintenance_checks_write('people_sync', array('60 of 70'), $st5, array('n' => 60, 'cut' => 'x')); $k5 = penumbra_maintenance_checks_read('people_sync', $st5);
penumbra_maintenance_checks_write('people_sync', array('all well'), $st5); $l5 = penumbra_maintenance_checks_read('people_sync', $st5);
file_put_contents(penumbra_maintenance_control_path('people_sync', 'checks', $st5), '{"at":"x","warnings":["a"],"stop":"60"}'); $m5 = penumbra_maintenance_checks_read('people_sync', $st5);
eq(array(isset($k5['stop']) ? $k5['stop'] : null, $k5['warnings'], isset($l5['stop']), $m5), array(array('n' => 60, 'cut' => 'x'), array('60 of 70'), false, array('at' => 'x', 'warnings' => array('a'))), 'FS-any-stop-kept: what a stop measured is kept with its words, until the next run writes its own');
foreach (array('fake_job', 'throw_job', 'people_sync') as $j5) { foreach (array('last', 'result', 'request', 'paused', 'checks') as $k5) { @unlink(penumbra_maintenance_control_path($j5, $k5, $st5)); } }
@unlink($ap5 . $DS5 . 'fake_job.php'); @unlink($ap5 . $DS5 . 'throw_job.php'); @rmdir($ap5); @rmdir($st5);

// ------------------------------------------------------- 6. (2026-12-23, fsweep) a run that stops half way; late times; the runs list
echo "6. a run the runner dies in, a time near midnight, the Health page's list of runs\n";
@mkdir($st5); @mkdir($ap5);
$p6 = penumbra_maintenance_control_path('half_job', 'result', $st5);
$reg6 = array('half_job' => array('file' => 'half_job.php', 'function' => 'pnb_half_job_run', 'label' => 'Half', 'log_prefix' => 'half_', 'audit_action' => 'HALF'));
$cfg6 = array('half_job' => '00:00');
$row6 = function () use ($cfg6, $reg6, $st5) { $s = penumbra_maintenance_status($cfg6, date('Y-m-d') . ' 12:00', penumbra_maintenance_read_controls($cfg6, $reg6, $st5), $reg6); return $s['jobs']['half_job']; };
// the job reads what the runner wrote before it: all there is of it when the runner dies here
file_put_contents($ap5 . $DS5 . 'half_job.php', '<?php function pnb_half_job_run(array $o) { $GLOBALS["pnb_half_saw"] = json_decode((string)@file_get_contents($GLOBALS["p6"]), true); return 0; }');
penumbra_maintenance_result_write('half_job', $st5, array('finished' => '2026-12-01 03:15:09', 'exit' => 0, 'secs' => 1.0, 'error' => null, 'reason' => 'scheduled 00:00'));
$t6 = time();
penumbra_maintenance_tick($cfg6, $ap5, $log5, $st5, $reg6);
$saw = isset($GLOBALS['pnb_half_saw']) ? $GLOBALS['pnb_half_saw'] : null;
ok(is_array($saw) && isset($saw['started'], $saw['started_at']) && $saw['started_at'] >= $t6 && $saw['started_at'] <= time() && $saw['started'] === date('Y-m-d H:i:s', $saw['started_at'])
    && array_key_exists('finished', $saw) && $saw['finished'] === null && $saw['exit'] === null, 'FS-started-first: while the job runs its record says when it began and that it has not ended');
$r6 = $row6();
ok($r6['result']['exit'] === 0 && $r6['result']['error'] === null && strpos($r6['result']['label'], 'ok in ') === 0 && json_decode(file_get_contents($p6), true)['started'] === $saw['started'], 'FS-ended: the run that ended reads as before, its start kept in the file');
// the record of a run the runner died in, by its age
$dead = function ($min) use ($st5) { $at = time() - $min * 60; penumbra_maintenance_result_write('half_job', $st5, array('started' => date('Y-m-d H:i:s', $at), 'started_at' => $at, 'finished' => null, 'exit' => null, 'secs' => null, 'error' => null, 'reason' => 'scheduled 00:00')); return date('Y-m-d H:i:s', $at); };
$dead(14);
$r6 = $row6();
eq(array($r6['result'], $r6['last']), array(null, date('Y-m-d')), 'FS-still-going: 14 minutes on it is not called stopped (the hub says launched)');
$at6 = $dead(16);
$r6 = $row6()['result'];
eq($r6, array('finished' => $at6, 'exit' => null, 'secs' => null, 'error' => 'never finished', 'reason' => 'scheduled 00:00',
    'label' => 'started ' . (substr($at6, 0, 10) === date('Y-m-d') ? substr($at6, 11, 5) : substr($at6, 0, 16)) . ', never finished'), 'FS-stopped: 16 minutes on it is a run that never finished');
$at6 = $dead(1500);
eq($row6()['result']['label'], 'started ' . substr($at6, 0, 16) . ', never finished', 'FS-stopped-yesterday: with its date, not on the day it began');
// what the Health page makes of it: health.php's own lines, for the strip's chip and for the card's row
$HP6 = is_file($app . $DS5 . 'health.php') ? str_replace("\r\n", "\n", file_get_contents($app . $DS5 . 'health.php')) : '';
$cut6 = function ($from, $to) use ($HP6) { $a = strpos($HP6, $from); $b = $a === false ? false : strpos($HP6, $to, $a); return $b === false ? '' : substr($HP6, $a, $b - $a); };
if (!function_exists('pnb_h')) { function pnb_h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); } }
$chip6 = $cut6('      foreach ($mjC as $mjName => $mjJ) {', "      if (\$mjV === '')");
$line6 = $cut6("          if (!empty(\$mj['paused']))        { \$mSt = 'paused';", "          \$mNext = isset(");
$say6 = function () use ($row6, $chip6, $line6) {
    $mj = $row6(); $mjC = array('half_job' => $mj); $mjOkN = 0; $mjV = ''; $mjTone = 'ok'; $mjBits = array(); eval($chip6);
    $mRes = $mj['result'] ? $mj['result'] : array(); $mResOk = $mRes && empty($mRes['error']) && isset($mRes['exit']) && (int)$mRes['exit'] === 0; $mSt = ''; eval($line6);
    return array($mjV, $mjTone, $mSt);
};
$dead(14); $a6 = $say6(); $dead(16); $b6 = $say6();
eq(array($chip6 !== '' && $line6 !== '', $a6, $b6), array(true, array('', 'ok', 'launched'), array('FAILED', 'bad', 'failed')), 'FS-stopped-on-the-page: the chip and the row say FAILED, not OK - and LAUNCHED while it may be going');
// the next run clears it; a record of a hub without the start reads as it did; half a record is no result
file_put_contents(penumbra_maintenance_control_path('half_job', 'request', $st5), "on\n");
penumbra_maintenance_tick($cfg6, $ap5, $log5, $st5, $reg6);
ok($row6()['result']['exit'] === 0 && strpos($row6()['result']['label'], 'ok in ') === 0, 'FS-stopped-cleared: a run after it that ends clears it');
penumbra_maintenance_result_write('half_job', $st5, array('finished' => '2026-12-01 03:15:09', 'exit' => 0, 'secs' => 1.0, 'error' => null, 'reason' => 'x'));
eq($row6()['result']['label'], 'ok in 1 s', 'FS-older-record: one written by the hub before this, without a start, reads as it did');
penumbra_maintenance_result_write('half_job', $st5, array('started' => '2026-12-01 03:15:09', 'finished' => null));
eq($row6()['result'], null, 'FS-half-record: a start without its moment is no result');
foreach (array('last', 'result', 'request') as $k5) @unlink(penumbra_maintenance_control_path('half_job', $k5, $st5));
@unlink($ap5 . $DS5 . 'half_job.php'); @rmdir($ap5); @rmdir($st5);

// a time after 23:50: the cycles are five minutes apart, the day's last may be at 23:55 (or, a cycle being long, earlier)
$late = array();
foreach (array('23:49', '23:50', '23:55', '23:58', '23:59') as $c) { foreach (array('23:48', '23:49', '23:50', '23:55') as $n) $late[$c][$n] = penumbra_maintenance_due($c, '2026-12-23 ' . $n, '2026-12-22')['due']; }
$after50 = array('23:48' => false, '23:49' => false, '23:50' => true, '23:55' => true);
eq($late, array('23:49' => array('23:48' => false, '23:49' => true, '23:50' => true, '23:55' => true), '23:50' => $after50, '23:55' => $after50, '23:58' => $after50, '23:59' => $after50), 'FS-late-times: a job set after 23:50 is due from 23:50, one before it at its time');
ok(penumbra_maintenance_due('23:58', '2026-12-23 23:55', '2026-12-23')['due'] === false && strpos(penumbra_maintenance_due('23:58', '2026-12-23 12:00', '')['reason'], 'before 23:58') === 0
    && strpos(penumbra_maintenance_due('23:58', '2026-12-23 23:52', '')['reason'], 'scheduled 23:58, now 23:52') === 0, 'FS-late-times-words: once a day, and every word names the time that was set');
$s6 = penumbra_maintenance_status(array('files_purge' => '23:58'), '2026-12-23 12:00', array('last' => array(), 'requested' => array(), 'paused' => array(), 'result' => array(), 'checks' => array()));
ok($s6['jobs']['files_purge']['time'] === '23:58' && $s6['jobs']['files_purge']['next'] === 'today', 'FS-late-times-shown: the page shows the time that was set');
ok(strpos($s6['jobs']['files_purge']['label'], 'never one on hold or in its keep period') !== false, 'FS-purge-label: the clean-up is said to leave the files on hold and those in a keep period');

// the Health page's list of runs: at most as many as asked, and how many there were in the days
if (!function_exists('mb_substr')) { function mb_substr($s, $a, $n = null) { return substr($s, $a, $n); } }
class Stmt6 {
    public $b = array(), $q, $r = array();
    function __construct($q) { $this->q = $q; }
    function bindValue($k, $v, $t = null) { $this->b[$k] = $v; }
    function execute() {
        preg_match_all('/(?<!\d):[a-z]\w*/', $this->q, $m); $want = array_unique($m[0]); sort($want); $have = array_keys($this->b); sort($have);
        if ($want !== $have) throw new Exception('ORA-01036: the binds are not the statement\'s');
        $GLOBALS['B6'] = $this->b;
        $n = $this->b[':days'] === 30 ? $GLOBALS['N6'] : 0;
        if (strpos($this->q, 'COUNT(*)') !== false) { if (!empty($GLOBALS['FAIL6'])) throw new Exception('ORA-01013'); $GLOBALS['COUNTS6']++; $this->r = array(array('N' => (string)$n)); return; }
        preg_match('/FETCH FIRST (\d+) ROWS/', $this->q, $f);
        for ($i = $n; $i > max(0, $n - (int)$f[1]); $i--) $this->r[] = array('ID' => $i, 'ACTION' => 'FILES_PURGE', 'USER_ID' => 'SCHEDULER', 'TS' => '12-23 03:15', 'SOURCE_DATA' => '{"message":"m"}', 'AFTER_JSON' => '{}');
    }
    function fetch($m = null) { return $this->r ? array_shift($this->r) : false; }
}
class Conn6 { function prepare($q) { return new Stmt6($q); } }
if (!function_exists('getConnectionForTable')) { function getConnectionForTable($t) { return new Conn6(); } }
if (is_file($app . $DS5 . 'penumbra_health.php')) require_once $app . $DS5 . 'penumbra_health.php';
$runs6 = function ($n, $fail = false) { $GLOBALS['N6'] = $n; $GLOBALS['FAIL6'] = $fail; $GLOBALS['COUNTS6'] = 0; $r = penumbra_maintenance_runs(120); return array(count($r['rows']), $r['total'], $r['error'], $GLOBALS['COUNTS6']); };
eq(array($runs6(45), $runs6(120), $runs6(150), $runs6(150, true)), array(array(45, 45, null, 0), array(120, 120, null, 1), array(120, 150, null, 1), array(120, null, null, 0)),
    'FS-runs-total: a full list is counted, one with room is its own count; a count that fails leaves the list as it is');
$tail6 = $cut6("    <?php if (count(\$mRows) > \$mFirst) {\n          /*", "    <?php } elseif (!empty(\$mRuns['error']))");
$tail6 = preg_replace('/\s*<\?php } \?>\s*$/', '', $tail6);
$words6 = function ($rows, $total) use ($tail6) {
    $mRows = array_fill(0, $rows, 0); $mFirst = 3; $mRuns = array('total' => $total);
    ob_start(); eval('?>' . $tail6 . '<?php }'); $h = ob_get_clean();
    preg_match('/data-some="([^"]*)" data-all="([^"]*)"/', $h, $m);
    return array(isset($m[1]) ? $m[1] : null, isset($m[2]) ? $m[2] : null, preg_replace('/ \xC2\xB7 each job.*$/s', '', preg_replace('/^.*runs \xC2\xB7 /s', '', html_entity_decode(strip_tags($h), ENT_QUOTES, 'UTF-8'))));
};
eq(array($words6(45, 45), $words6(120, 150), $words6(120, null)), array(
    array('3 of 45', 'all 45', '3 of 45 in the last 30 days'),
    array('3 of the latest 120 (150 in the last 30 days)', 'all of the latest 120 (150 in the last 30 days)', '3 of the latest 120 (150 in the last 30 days)'),
    array('3 of the latest 120', 'all of the latest 120', '3 of the latest 120')), 'FS-runs-words: the line says how many are listed and how many there were - and no number of days when they could not be counted');

// ------------------------------------------------------- 7. (2026-12-23, fsweep) "Run anyway": a job that stopped on purpose, let past its stop once
echo "7. Run anyway: a journal-file job that stopped on purpose, let past its stop once\n";
@mkdir($st5); @mkdir($ap5);
$cp7 = function ($n, $k) use ($st5) { return penumbra_maintenance_control_path($n, $k, $st5); };
$all7 = penumbra_maintenance_jobs();
eq(array_keys(array_filter($all7, function ($j) { return !empty($j['force']); })), array('files_purge', 'files_expiry'), 'FS-any-who: the two jobs of the journal\'s files that stop on purpose, and no other');
// what a request file asks for: the button's word and nothing else, and only for an hour
$read7 = array();
foreach (array('none' => null, 'on' => "on\n", 'by hand, empty' => '', 'off' => "off\n", 'force' => "force\n", 'by hand' => "Force\r\n", 'another word' => "forced\n", 'more words' => "force on\n") as $k => $c) {
    @unlink($cp7('files_purge', 'request')); if ($c !== null) file_put_contents($cp7('files_purge', 'request'), $c);
    $read7[$k] = penumbra_maintenance_request_read('files_purge', $st5);
}
eq($read7, array('none' => '', 'on' => 'run', 'by hand, empty' => 'run', 'off' => '', 'force' => 'force', 'by hand' => 'force', 'another word' => 'run', 'more words' => 'run'), 'FS-any-read: only the word itself is a "Run anyway"; every other request stays a plain one');
$age7 = array();
foreach (array(0, 59, 61, 3000) as $min) { file_put_contents($cp7('files_purge', 'request'), "force\n"); touch($cp7('files_purge', 'request'), time() - $min * 60); $age7[$min] = penumbra_maintenance_request_read('files_purge', $st5); }
eq($age7, array(0 => 'force', 59 => 'force', 61 => 'run', 3000 => 'run'), 'FS-any-hour: one not taken up within the hour is a plain request: the job judges for itself again');
@unlink($cp7('files_purge', 'request'));
eq(array(penumbra_maintenance_request_force('files_purge', $st5), @file_get_contents($cp7('files_purge', 'request')), penumbra_maintenance_request_force('people_sync', $st5), is_file($cp7('people_sync', 'request')),
    penumbra_maintenance_request_force('no_such_job', $st5), penumbra_maintenance_request_force('../x', $st5)), array(true, "force\n", false, false, false, false), 'FS-any-ask: written for a job that allows it, for no other');
$c7 = penumbra_maintenance_read_controls(null, $all7, $st5);
eq(array($c7['requested'], $c7['forced']), array(array('files_purge' => true), array('files_purge' => true)), 'FS-any-controls: a request as any other, and marked');
$r7 = penumbra_maintenance_status(null, '2026-12-23 12:00', $c7, $all7)['jobs'];
eq(array($r7['files_purge']['requested'], $r7['files_purge']['forced'], $r7['files_purge']['next'], $r7['files_expiry']['forced']), array(true, true, 'next_cycle', false), 'FS-any-status: the page knows what waits');
@unlink($cp7('files_purge', 'request'));
// when it may be offered: after a stop (exit 2) of a job that allows it
$can7 = array();
foreach (array('stopped' => array('exit' => 2), 'ok' => array('exit' => 0), 'failed' => array('exit' => 1), 'locked' => array('exit' => 3), 'threw' => array('exit' => null, 'error' => 'boom'), 'never ran' => null) as $k => $res)
    $can7[$k] = array(penumbra_maintenance_can_force($all7['files_expiry'], $res), penumbra_maintenance_can_force($all7['people_sync'], $res));
eq($can7, array('stopped' => array(true, false), 'ok' => array(false, false), 'failed' => array(false, false), 'locked' => array(false, false), 'threw' => array(false, false), 'never ran' => array(false, false)),
    'FS-any-when: after a run that stopped on purpose, of one of the two, and at no other time');

// the runner: a job that stops unless it is let past, one that does not allow it, one that runs before them
file_put_contents($ap5 . $DS5 . 'any_job.php', '<?php function pnb_any_a(array $o) { $GLOBALS["any7"][] = array("a", $o); if (!empty($GLOBALS["during7"])) $GLOBALS["during7"](); return 0; }'
    . ' function pnb_any_b(array $o) { $GLOBALS["any7"][] = array("b", $o); return empty($o["force"]) ? 2 : 0; } function pnb_any_c(array $o) { $GLOBALS["any7"][] = array("c", $o); return 2; }');
$j7 = function ($f, $more = array()) { return array('file' => 'any_job.php', 'function' => $f, 'label' => $f, 'log_prefix' => 'any_', 'audit_action' => 'ANY') + $more; };
$reg7 = array('a_job' => $j7('pnb_any_a'), 'b_job' => $j7('pnb_any_b', array('force' => true)), 'c_job' => $j7('pnb_any_c'));
$log7 = array(); $say7 = function ($m) use (&$log7) { $log7[] = $m; };
$tick7 = function ($cfg = array('b_job' => '23:49')) use ($ap5, $st5, $reg7, $say7, &$log7) {   // on no schedule before the day's end: each test asks
    $GLOBALS['any7'] = array(); $log7 = array(); penumbra_maintenance_tick($cfg, $ap5, $say7, $st5, $reg7); return $GLOBALS['any7'];
};
$ask7 = function ($n, $word, $min = 0) use ($cp7) { file_put_contents($cp7($n, 'request'), $word . "\n"); if ($min) touch($cp7($n, 'request'), time() - $min * 60); };
$row7 = function ($n = 'b_job') use ($reg7, $st5) { return penumbra_maintenance_status(array(), date('Y-m-d') . ' 12:00', penumbra_maintenance_read_controls(array(), $reg7, $st5), $reg7)['jobs'][$n]; };
$ask7('b_job', 'on');
$got = $tick7(); $w = $row7();
eq(array($got, $w['result']['exit'], $w['can_force'], $w['requested']), array(array(array('b', array())), 2, true, false), 'FS-any-run-now: Run now never goes past a stop; after it Run anyway may be offered');
$ask7('b_job', 'force');
$got = $tick7(); $w = $row7();
ok($got === array(array('b', array('force' => true))) && $w['result']['exit'] === 0 && $w['can_force'] === false && !$w['requested'] && !$w['forced'] && !is_file($cp7('b_job', 'request'))
    && substr($w['result']['reason'], -12) === ', run anyway' && strpos($log7[0], ', run anyway)') !== false, 'FS-any-runs: let past its stop, once - its request is gone, its log line and its result say so, and it is offered no more');
eq($tick7(), array(), 'FS-any-once: the next cycle runs nothing');
$ask7('b_job', 'on');
eq($tick7(), array(array('b', array())), 'FS-any-once-only: the run after it stops again as ever');
$ask7('b_job', 'force', 61);
eq($tick7(), array(array('b', array())), 'FS-any-late: taken up after more than an hour (the runner stood still) it is a plain run');
$ask7('c_job', 'force');
eq($tick7(), array(array('c', array())), 'FS-any-not-allowed: the word in the file of a job that does not allow it is a plain request');
// a request that cannot be taken away would let it past its stop on every cycle: then it is a plain run
$ask7('b_job', 'force'); chmod($cp7('b_job', 'request'), 0444);
$got = $tick7(); $still = is_file($cp7('b_job', 'request')) && trim(file_get_contents($cp7('b_job', 'request'))) === 'force'; chmod($cp7('b_job', 'request'), 0666); @unlink($cp7('b_job', 'request'));
if ($still) eq($got, array(array('b', array())), 'FS-any-stuck: with a request file that cannot be removed it is not let past');
else ok(!is_file($cp7('b_job', 'request')) && $got === array(array('b', array('force' => true))), 'FS-any-stuck: (this system removes a read-only file) let past once');
// an earlier job of the cycle runs for minutes: what the button says at the moment counts
$GLOBALS['during7'] = function () use ($cp7) { file_put_contents($cp7('b_job', 'request'), "off\n"); };
$ask7('a_job', 'on'); $ask7('b_job', 'force'); @unlink($cp7('b_job', 'last')); $before = @file_get_contents($cp7('b_job', 'result'));
$got = $tick7();
ok($got === array(array('a', array())) && (bool)preg_grep("/'b_job' not run - its request was withdrawn/", $log7) && !is_file($cp7('b_job', 'last')) && @file_get_contents($cp7('b_job', 'result')) === $before, 'FS-any-withdrawn: taken back while an earlier job runs, it does not run');
$GLOBALS['during7'] = function () use ($cp7) { file_put_contents($cp7('b_job', 'request'), "on\n"); };
$ask7('a_job', 'on'); $ask7('b_job', 'force');
eq($tick7(), array(array('a', array()), array('b', array())), 'FS-any-changed: Run now pressed meanwhile: a plain run');
$GLOBALS['during7'] = function () use ($cp7) { file_put_contents($cp7('b_job', 'request'), "off\n"); };
$ask7('b_job', 'force'); @unlink($cp7('a_job', 'last')); @unlink($cp7('b_job', 'last'));
eq($tick7(array('a_job' => '00:00', 'b_job' => '00:00')), array(array('a', array()), array('b', array())), 'FS-any-scheduled: taken back, but due by its time as well: it runs, as on any night');
$GLOBALS['during7'] = null;
foreach (array('a_job', 'b_job', 'c_job') as $n) foreach (array('last', 'result', 'request') as $k) @unlink($cp7($n, $k));

// the Health page's half: health.php's own action, with what it writes, and the card's own row
if (!function_exists('penumbraCsrfGuard')) { function penumbraCsrfGuard($a) { $GLOBALS['CSRF7']++; } }
if (!function_exists('logPenumbraAudit')) { function logPenumbraAudit($r, $a, $b, $c, $m) { $GLOBALS['AUD7'][] = array($a, $m); } }
function hdr7($h) { }
function code7($c) { $GLOBALS['CODE7'] = $c; }
$act7 = str_replace(array('header(', 'http_response_code(', 'exit;'), array('hdr7(', 'code7(', 'return;'), $cut6("if (isset(\$_POST['action']) && \$_POST['action'] === 'job') {", '// --- known-window mute toggle'));
$had7 = isset($GLOBALS['config']) ? $GLOBALS['config'] : null; $GLOBALS['config'] = array('maintenance_state_dir' => $st5);
$post7 = function ($do, $job = 'files_purge', $admin = true, $at = null) use ($act7, $st5) {   // $at: the stop it answers - the last run's, another, or false for none
    if ($at === null) { $lr = penumbra_maintenance_result_read($job, $st5); $at = $lr ? $lr['finished'] : false; }
    $GLOBALS['CODE7'] = 200; $GLOBALS['CSRF7'] = 0; $GLOBALS['AUD7'] = array(); $_POST = array('action' => 'job', 'do' => $do, 'job' => $job) + ($at === false ? array() : array('at' => $at)); $isAdmin = $admin; $config = $GLOBALS['config'];
    ob_start(); eval($act7); $j = json_decode((string)ob_get_clean(), true);
    return array($GLOBALS['CODE7'], isset($j['error']) ? $j['error'] : (isset($j['state']) ? $j['state'] : null), $GLOBALS['AUD7'], $GLOBALS['CSRF7']);
};
$res7 = function ($n, $exit) use ($st5) { penumbra_maintenance_result_write($n, $st5, array('finished' => date('Y-m-d') . ' 03:15:09', 'exit' => $exit, 'secs' => 1.0, 'error' => null, 'reason' => 'scheduled 03:15')); };
$file7 = function ($n = 'files_purge') use ($cp7) { return is_file($cp7($n, 'request')) ? file_get_contents($cp7($n, 'request')) : null; };
$res7('files_purge', 2); penumbra_maintenance_checks_write('files_purge', array('60 of 70 files would be removed at once.'), $st5);
$p = $post7('request_force', 'files_purge', false);
eq(array($act7 !== '', $p[0], $p[2], $file7()), array(true, 403, array(), null), 'FS-any-admins: nobody but an administrator');
$old7 = array(); foreach (array('last night\'s' => date('Y-m-d', time() - 86400) . ' 03:15:09', 'the page did not say' => false, 'nothing' => '') as $k => $x) { $p = $post7('request_force', 'files_purge', true, $x); $old7[$k] = array($p[0], $p[1], $p[2], $file7()); }
eq($old7, array_fill_keys(array_keys($old7), array(409, 'it has run again since this page was read - look at what it says now', array(), null)), 'FS-any-which-stop: it answers the stop the page showed, not a later one with other numbers');
$p = $post7('request_force');
ok($p[0] === 200 && $p[3] === 1 && $p[1]['requested'] === true && $p[1]['forced'] === true && $file7() === "force\n", 'FS-any-post: asked for');
ok(count($p[2]) === 1 && $p[2][0][0] === 'MAINT_JOB_ANYWAY' && $p[2][0][1] === 'files_purge run anyway requested from the Health hub, once past its own stop (' . $all7['files_purge']['label'] . ') - it had stopped at: 60 of 70 files would be removed at once.', 'FS-any-history: written to the history as itself, with what it had stopped at');
$p = $post7('request'); $a = $file7(); $q = $post7('cancel_request'); $b = $file7(); $r = $post7('cancel_request');
eq(array($a, $p[2][0][0], $q[0], $b, $q[2][0][0], $r[0], $r[1], $r[2]), array("on\n", 'MAINT_JOB_REQUEST', 200, "off\n", 'MAINT_JOB_CANCEL', 409, 'nothing to withdraw - the run has started, or its request was withdrawn already', array()), 'FS-any-back: Run now makes it a plain one, Withdraw takes it back - and says so when the run has it already');
$no7 = array(); @unlink($cp7('files_purge', 'request'));
foreach (array('ok' => 0, 'failed' => 1, 'locked' => 3) as $k => $x) { $res7('files_purge', $x); $p = $post7('request_force'); $no7[$k] = array($p[0], $p[2], $file7()); }
@unlink($cp7('files_purge', 'result')); $p = $post7('request_force'); $no7['never ran'] = array($p[0], $p[2], $file7());
$res7('people_sync', 2); $p = $post7('request_force', 'people_sync'); $no7['another job'] = array($p[0], $p[2], $file7('people_sync'));
eq($no7, array_fill_keys(array('ok', 'failed', 'locked', 'never ran', 'another job'), array(409, array(), null)), 'FS-any-only-then: refused unless the last run stopped on purpose, whatever an old page still shows');
// the row, and the note under it that says what the job stopped at
$line7 = $cut6("      <div class=\"pnb-row\" data-job=\"<?php echo pnb_h(\$mName); ?>\" role=\"row\">", "    <?php } ?>\n    </div>\n    <?php /* The three newest runs");
$next7 = $cut6("          if     (\$mNext === 'next_cycle')", "          \$mDetail = ");
$btn7 = function ($n) use ($line7, $next7, $st5) {
    $all = penumbra_maintenance_jobs(); $mj = penumbra_maintenance_status(null, date('Y-m-d') . ' 12:00', penumbra_maintenance_read_controls(null, $all, $st5), $all)['jobs'][$n];
    $mName = $n; $mRes = $mj['result'] ? $mj['result'] : array(); $mSt = 'x'; $mTone = ''; $mTime = ''; $mNext = $mj['next']; eval($next7); $mDetail = $mNextTxt;
    ob_start(); eval('?>' . $line7); $h = ob_get_clean();
    preg_match_all('/data-job-act="([a-z_]+)" data-job="([a-z_]+)"(?: data-at="([^"]*)")?( data-sure="[^"]+")?[^>]*>([^<]+)</', $h, $m, PREG_SET_ORDER);
    return array($mNextTxt, array_map(function ($x) { return $x[1] . ':' . $x[2] . ($x[4] !== '' ? ':asks' : '') . ($x[3] !== '' ? ':' . $x[3] : '') . ':' . $x[5]; }, $m));
};
$res7('files_purge', 2); $s1 = $btn7('files_purge'); $post7('request_force'); $s2 = $btn7('files_purge'); @unlink($cp7('files_purge', 'request')); $res7('files_purge', 0); $s3 = $btn7('files_purge'); $s4 = $btn7('people_sync');
eq(array($s1, $s2, $s3, $s4), array(
    array('not on the schedule', array('request:files_purge:Run now', 'pause:files_purge:Pause', 'request_force:files_purge:asks:' . date('Y-m-d') . ' 03:15:09:Run anyway')),
    array('runs anyway on the next cycle', array('cancel_request:files_purge:Withdraw', 'pause:files_purge:Pause')),
    array('not on the schedule', array('request:files_purge:Run now', 'pause:files_purge:Pause')),
    array('not on the schedule', array('request:people_sync:Run now', 'pause:people_sync:Pause'))), 'FS-any-row: the button in the note of a job that stopped, which asks once more; Withdraw while it waits; gone after a run that ends');
// the list of runs asks for it too
$GLOBALS['N6'] = 1; $GLOBALS['FAIL6'] = false; $GLOBALS['COUNTS6'] = 0; penumbra_maintenance_runs(5);
ok(in_array('MAINT_JOB_ANYWAY', (array)$GLOBALS['B6'], true) && in_array('MAINT_JOB_REQUEST', (array)$GLOBALS['B6'], true), 'FS-any-listed: the page\'s latest runs list it');
$GLOBALS['config'] = $had7; $_POST = array();
foreach (array('files_purge', 'people_sync', 'files_expiry') as $n) foreach (array('last', 'result', 'request', 'checks') as $k) @unlink($cp7($n, $k));
@unlink($ap5 . $DS5 . 'any_job.php'); @rmdir($ap5); @rmdir($st5);

echo "\nPASS: $PASS   FAIL: $FAIL\n";
echo 'RESULT: ' . ($FAIL === 0 ? 'GREEN' : 'RED') . "\n";
