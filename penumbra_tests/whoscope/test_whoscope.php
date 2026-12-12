<?php
/**
 * NOTICE / MAINTENANCE PEOPLE SUITE (2026-12-11, whoscope).
 *
 * system_notice.php gained a People dropdown per half: Everyone, or an access
 * control list of Unity IDs and 2, 4 or 6-digit OUCs (the Save dialog's Access
 * List entries). It narrows "Applies to": "tag fin, only for OUC 1401". The
 * rules pinned here, from the SHIPPED files:
 *
 *   A. penumbra_notice_who_entry(): what one entry is (Unity ID, OUC, refused).
 *   B. penumbra_notice_who_clean() + scope_clean(): no 'who' key = everyone,
 *      and the old {type, values} shape is unchanged; a list that reads to
 *      nothing is kept as [] = NOBODY (fails open).
 *   C. penumbra_notice_who_matches(): Unity ID (any case) and the person's 6, 4
 *      and 2-digit OUC, as checkAuthorization() reads them; the person comes
 *      from $currentUserKey / $user_ouc when none is passed.
 *   D. the gates: All Reports + people = the early gate, for those people only;
 *      a report scope + people = the per-report gate, for both at once; admins
 *      never.
 *   E. penumbra_active_notice(): only the people listed see it.
 *   F. save(): the list is stored; a maintenance write that does not mention
 *      scope keeps it (the watchdog); retag() keeps it. (sweep) The watchdog's
 *      'carry' writes what is live when it writes: a window ended or run out
 *      since its read stays off, an admin's change since then stays.
 *   G. labels and the admins' maintenance line.
 *   H. system_notice.php: pnb_notice_posted_who() / pnb_notice_who_problem(); (sweep) a post with no
 *      People field keeps the live list, a refused post is drawn again as posted, the box's markup.
 *   I. wiring pins, (sweep) the picker on the app's people helper, the audit row, the Tags tool's
 *      warning, query.php's tag lookup skipped for people a window does not list.
 *
 *   php -n -d extension_dir=ext -d extension=php_mbstring.dll test_whoscope.php --app=<dir> [--control] [--mutant=N]
 *     --mutant=1  the early gate ignores the people list            (2 RED)
 *     --mutant=2  the per-report gate ignores the people list       (1 RED)
 *     --mutant=3  an empty people list matches everyone             (2 RED)
 *     --mutant=4  the 4 and 2-digit OUC prefixes are not checked    (5 RED)
 *     --mutant=5  the notice ignores the people list                (2 RED)
 *     --mutant=6  posted entries that do not read are dropped       (2 RED)
 *     --mutant=7  a post with no People field reads as Everyone      (2 RED)
 *     --mutant=8  'keep' drops the live list                         (1 RED)
 *     --mutant=9  save() writes the watchdog's copy back               (3 RED)
 *   --monitor=<penumbra_monitor.php> (default: D:\\Utilities\\PHP_penumbra, else the share)
 * EXPECTED: "SUMMARY  pass=119  fail=0" (2026-12-11, sweep); --control: fail=1.
 * No database, no mail; the state file is a temp file.
 */
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { if (!(error_reporting() & $no)) return false; throw new ErrorException($str, 0, $no, $file, $line); });

$opt = array('app' => '', 'control' => false, 'mutant' => 0, 'monitor' => '');
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--app=') === 0) $opt['app'] = rtrim(substr($a, 6), '/\\');
    elseif (strpos($a, '--monitor=') === 0) $opt['monitor'] = substr($a, 10);
    elseif ($a === '--control') $opt['control'] = true;
    elseif (strpos($a, '--mutant=') === 0) $opt['mutant'] = (int)substr($a, 9);
}
if ($opt['app'] === '') { fwrite(STDERR, "--app=<dir> is required\n"); exit(2); }
if (!function_exists('mb_substr')) { fwrite(STDERR, "mbstring is not loaded (see run.ps1)\n"); exit(2); }
$APP = $opt['app'];
$M = $opt['mutant'];

$PASS = 0; $FAIL = 0;
function ok($cond, $label, $got = null) {
    global $PASS, $FAIL;
    if ($cond) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label" . ($got !== null ? ' (got: ' . (is_string($got) ? $got : json_encode($got)) . ')' : '') . "\n"; }
}
function section($s) { echo "\n== $s\n"; }
function patch_once($src, $from, $to, $why) {
    $n = substr_count($src, $from);
    if ($n !== 1) { fwrite(STDERR, "$why: anchor matched $n times\n"); exit(2); }
    return str_replace($from, $to, $src);
}
function lift($src, $names) {
    $t = token_get_all($src); $n = count($t); $out = ''; $found = array();
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($t[$i]) || $t[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        while ($j < $n && is_array($t[$j]) && $t[$j][0] === T_WHITESPACE) $j++;
        if ($j >= $n || !is_array($t[$j]) || $t[$j][0] !== T_STRING) continue;
        if (!in_array($t[$j][1], $names, true) || in_array($t[$j][1], $found, true)) continue;
        $depth = 0; $started = false; $buf = '';
        for ($k = $i; $k < $n; $k++) {
            $tok = $t[$k];
            if (is_array($tok)) {
                if ($tok[0] === T_CURLY_OPEN || $tok[0] === T_DOLLAR_OPEN_CURLY_BRACES) { $depth++; $started = true; }
                $buf .= $tok[1];
            } else {
                if ($tok === '{') { $depth++; $started = true; } elseif ($tok === '}') { $depth--; }
                $buf .= $tok;
            }
            if ($started && $depth === 0) break;
        }
        $out .= $buf . "\n"; $found[] = $t[$j][1];
    }
    $miss = array_diff($names, $found);
    if ($miss) { fwrite(STDERR, 'lift: not found: ' . implode(', ', $miss) . "\n"); exit(2); }
    return $out;
}

// ------------------------------------------------------------ load the module
$stateFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_whoscope_' . getmypid() . '.json';
$config = array('notice_state_file' => $stateFile);
$modSrc = file_get_contents($APP . DIRECTORY_SEPARATOR . 'penumbra_notice.php');
if ($M === 1) $modSrc = patch_once($modSrc, "if (!empty(\$st['maintenance']) && !penumbra_notice_who_matches(\$st['maintenance']['scope'], \$viewer)) return false;", '', 'mutant1');
if ($M === 2) $modSrc = patch_once($modSrc, "return penumbra_notice_scope_matches(\$m['scope'], \$ctx) && penumbra_notice_who_matches(\$m['scope'], \$viewer);", "return penumbra_notice_scope_matches(\$m['scope'], \$ctx);", 'mutant2');
if ($M === 3) $modSrc = patch_once($modSrc, "if (!\$scope['who']) return false;", "if (!\$scope['who']) return true;", 'mutant3');
if ($M === 4) $modSrc = patch_once($modSrc, "\$creds[] = \$v['ouc']; \$creds[] = substr(\$v['ouc'], 0, 4); \$creds[] = substr(\$v['ouc'], 0, 2);", "\$creds[] = \$v['ouc'];", 'mutant4');
if ($M === 9) $modSrc = patch_once($modSrc, "if (isset(\$state['maintenance']) && is_array(\$state['maintenance']) && !empty(\$state['maintenance']['carry'])) {", 'if (false) {', 'mutant9');
if ($M === 5) $modSrc = patch_once($modSrc, "return (penumbra_notice_scope_matches(\$n['scope'], \$ctx) && penumbra_notice_who_matches(\$n['scope'], \$viewer)) ? \$n : null;", "return penumbra_notice_scope_matches(\$n['scope'], \$ctx) ? \$n : null;", 'mutant5');
$modTmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_whoscope_mod_' . getmypid() . '.php';
file_put_contents($modTmp, $modSrc);
require $modTmp;
register_shutdown_function(function () use ($modTmp, $stateFile) {
    foreach (array($modTmp, $stateFile) as $f) { if (is_file($f)) @unlink($f); }
});

function put_state($notice, $maint) { global $stateFile; file_put_contents($stateFile, json_encode(array('notice' => $notice, 'maintenance' => $maint))); }
function raw_state() { global $stateFile; return json_decode(file_get_contents($stateFile), true); }
$future = time() + 3600;
$W = function ($type, $values, $who = null) { $s = array('type' => $type, 'values' => $values); if ($who !== null) $s['who'] = $who; return $s; };
$jdoe = array('uid' => 'JDoe', 'ouc' => '140123');     // listed by Unity ID (any case)
$dept = array('uid' => 'asmith', 'ouc' => '140123');   // listed through an OUC only
$other = array('uid' => 'bjones', 'ouc' => '170101');  // not listed
$noouc = array('uid' => 'cwu', 'ouc' => '');
$ctxA = array('short_id' => 'awdpi', 'tags' => array('FIN'), 'conns' => array('ieprd'));
$ctxB = array('short_id' => 'hrlist', 'tags' => array('HR'), 'conns' => array('hr'));
$maint = function ($scope) use ($future) { return array('enabled' => true, 'message' => 'm', 'until' => $future, 'scope' => $scope); };
$note = function ($scope) { return array('message' => 'hello', 'level' => 'info', 'until' => 0, 'scope' => $scope); };

// ---------------------------------------------------------------------------
section('A. one entry');
$cases = array('jdoe' => 'jdoe', ' JDoe ' => 'jdoe', 'jdoe@ncsu.edu' => 'jdoe', 'Jane Doe <JDoe@ncsu.edu>' => 'jdoe',
               '14' => '14', '1401' => '1401', '140123' => '140123', '140' => '', '14012' => '', '1401234' => '',
               'public' => '', 'ADMINONLY' => '', 'x@gmail.com' => '', 'Jane Doe <x@gmail.com>' => '', 'two words' => '',
               'j.doe-2' => 'j.doe-2', '' => '', 'a,b' => '');
foreach ($cases as $in => $want) { ok(penumbra_notice_who_entry($in) === $want, "'$in' -> '$want'", penumbra_notice_who_entry($in)); }
ok(penumbra_notice_who_entry(array('jdoe')) === '' && penumbra_notice_who_entry(null) === '', 'a non-scalar is nothing');

// ---------------------------------------------------------------------------
section('B. clean');
ok(penumbra_notice_who_clean(null) === null, 'null = no filter (everyone)');
ok(penumbra_notice_who_clean(array()) === array() && penumbra_notice_who_clean('') === array() && penumbra_notice_who_clean(5) === array(), 'an empty or odd list = nobody, never everyone');
ok(penumbra_notice_scope_clean(penumbra_notice_scope_clean($W('all', array(), array('bad one')))) === $W('all', array(), array()), 'a list that read to nothing stays nobody when read again');
ok(penumbra_notice_who_clean(array('JDoe', 'jdoe', '1401', 'bad one')) === array('jdoe', '1401'), 'read, de-duplicated, the unreadable left out', penumbra_notice_who_clean(array('JDoe', 'jdoe', '1401', 'bad one')));
ok(penumbra_notice_who_clean(array('bad one', 'public')) === array(), 'a list where nothing reads = [] (nobody), never null (everyone)');
ok(penumbra_notice_who_clean('jdoe,1401') === array('jdoe', '1401'), 'a comma string reads too');
ok(penumbra_notice_scope_clean($W('conn', array('HR'))) === $W('conn', array('hr')), 'no who key: the old shape exactly');
ok(penumbra_notice_scope_clean($W('tag', array('FIN'), array('JDoe'))) === $W('tag', array('FIN'), array('jdoe')), 'a report scope keeps its people');
ok(penumbra_notice_scope_clean($W('all', array(), array('1401'))) === $W('all', array(), array('1401')), 'All Reports keeps its people');
ok(penumbra_notice_scope_clean($W('bogus', array('x'), array('jdoe'))) === $W('all', array(), array('jdoe')), 'an unknown type reads as all and still keeps its people');
$many = array(); for ($i = 0; $i < PENUMBRA_NOTICE_SCOPE_MAX + 20; $i++) $many[] = 'u' . $i;
ok(count(penumbra_notice_who_clean($many)) === PENUMBRA_NOTICE_SCOPE_MAX, 'capped like values');

// ---------------------------------------------------------------------------
section('C. who matches');
$sc = $W('all', array(), array('jdoe', '1401'));
ok(penumbra_notice_who_matches($W('all', array()), $other) === true, 'no list: everyone');
ok(penumbra_notice_who_matches($sc, $jdoe) === true, 'Unity ID, any case');
ok(penumbra_notice_who_matches($sc, $dept) === true, 'a 4-digit OUC covers the 6-digit department');
ok(penumbra_notice_who_matches($W('all', array(), array('14')), $dept) === true, 'a 2-digit OUC covers the college');
ok(penumbra_notice_who_matches($W('all', array(), array('140123')), $dept) === true, 'the full 6-digit OUC');
ok(penumbra_notice_who_matches($sc, $other) === false, 'someone else is not');
ok(penumbra_notice_who_matches($sc, $noouc) === false, 'no OUC header: only a Unity ID can match');
ok(penumbra_notice_who_matches($W('all', array(), array()), $jdoe) === false, 'an empty list matches nobody');
ok(penumbra_notice_who_matches($sc, array('uid' => '', 'ouc' => '')) === false, 'nobody signed in: never');
$GLOBALS['currentUserKey'] = 'jdoe'; $GLOBALS['user_ouc'] = '';
ok(penumbra_notice_who_matches($sc) === true, 'no person passed: the signed-in user ($currentUserKey)');
$GLOBALS['currentUserKey'] = 'zz'; $GLOBALS['user_ouc'] = '140199';
ok(penumbra_notice_who_matches($sc) === true, '...and $user_ouc');
$GLOBALS['currentUserKey'] = 'zz'; $GLOBALS['user_ouc'] = '';
ok(penumbra_notice_who_matches($sc) === false, '...neither listed');

// ---------------------------------------------------------------------------
section('D. the gates');
put_state(null, $maint($W('all', array(), array('jdoe', '1401'))));
ok(penumbra_maintenance_blocks(false, $jdoe) === true, 'All Reports + people: the early gate shuts out a listed person');
ok(penumbra_maintenance_blocks(false, $dept) === true, '...and one listed by OUC');
ok(penumbra_maintenance_blocks(false, $other) === false, '...and nobody else');
ok(penumbra_maintenance_blocks(true, $jdoe) === false, '...never an admin');
ok(penumbra_maintenance_blocks_report(false, $ctxA, $jdoe) === false, '...a site-wide window is still the early gate\'s alone');
put_state(null, $maint($W('tag', array('FIN'), array('jdoe'))));
ok(penumbra_maintenance_blocks(false, $jdoe) === false, 'a report scope + people: never the early gate');
ok(penumbra_maintenance_blocks_report(false, $ctxA, $jdoe) === true, '...the report gate: listed person, covered report');
ok(penumbra_maintenance_blocks_report(false, $ctxA, $other) === false, '...not listed: open');
ok(penumbra_maintenance_blocks_report(false, $ctxB, $jdoe) === false, '...listed, another report: open');
ok(penumbra_maintenance_blocks_report(true, $ctxA, $jdoe) === false, '...never an admin');
put_state(null, $maint($W('all', array(), array())));
ok(penumbra_maintenance_blocks(false, $jdoe) === false && penumbra_maintenance_blocks(false, $other) === false, 'a list that read to nothing shuts out nobody (fails open)');
put_state(null, $maint($W('all', array())));
ok(penumbra_maintenance_blocks(false, $other) === true, 'no list: everyone, as before');

// ---------------------------------------------------------------------------
section('E. the notice');
put_state($note($W('all', array(), array('1401'))), null);
ok(penumbra_active_notice(null, $dept) !== null, 'a listed person sees it on the home screen');
ok(penumbra_active_notice(null, $other) === null, 'nobody else does');
put_state($note($W('report', array('awdpi'), array('jdoe'))), null);
ok(penumbra_active_notice($ctxA, $jdoe) !== null && penumbra_active_notice($ctxB, $jdoe) === null && penumbra_active_notice($ctxA, $other) === null, 'report + people: both must hold');
put_state($note($W('all', array())), null);
ok(penumbra_active_notice(null, $other) !== null, 'no list: everyone, as before');

// ---------------------------------------------------------------------------
section('F. save, the watchdog, retag');
if (is_file($stateFile)) unlink($stateFile);
penumbra_notice_save(array('notice' => $note($W('tag', array('FIN'), array('JDoe', '1401'))),
                           'maintenance' => $maint($W('all', array(), array('jdoe')))));
$r = raw_state();
ok($r['notice']['scope'] === $W('tag', array('FIN'), array('jdoe', '1401')), 'the notice\'s list is stored, cleaned', $r['notice']['scope']);
ok($r['maintenance']['scope'] === $W('all', array(), array('jdoe')), 'the window\'s list is stored', $r['maintenance']['scope']);
penumbra_notice_save(array('notice' => array('message' => 'watchdog', 'level' => 'warn', 'set_by' => 'monitor'),
                           'maintenance' => array('enabled' => true, 'message' => 'm', 'until' => $future)));
$r = raw_state();
ok($r['maintenance']['scope'] === $W('all', array(), array('jdoe')), 'a write that does not mention scope keeps the list (a watchdog never widens a lockout to everyone)', $r['maintenance']['scope']);
ok(!isset($r['notice']['scope']['who']), 'the watchdog\'s own notice is for everyone');
penumbra_notice_save(array('maintenance' => $maint($W('tag', array('OSP'), array('jdoe')))));
penumbra_notice_retag('OSP', 'FIN');
$r = raw_state();
ok($r['maintenance']['scope'] === $W('tag', array('FIN'), array('jdoe')), 'a tag rename keeps the list', $r['maintenance']['scope']);
// (sweep) The watchdog read the file, an admin then acted, the watchdog writes its copy ('carry'): what is live NOW is written
$carry = array('enabled' => true, 'message' => 'stale', 'until' => $future, 'set_by' => 'admin1', 'carry' => true);
put_state(null, null);   // ended in between
penumbra_notice_save(array('notice' => array('message' => 'watchdog', 'level' => 'warn', 'set_by' => 'monitor'), 'maintenance' => $carry));
$r = raw_state();
ok($r['maintenance'] === null && $r['notice']['message'] === 'watchdog', 'carry: a window ended since the watchdog read the file stays off (it came back on, for everyone)', $r);
put_state(null, array('enabled' => true, 'message' => 'm', 'until' => time() - 5, 'set_by' => 'a', 'set_at' => time() - 99, 'scope' => $W('all', array(), array('jdoe'))));   // ran out in between
penumbra_notice_save(array('notice' => null, 'maintenance' => $carry));
ok(raw_state()['maintenance'] === null, 'carry: ...and one that ran out stays off (it came back for two more hours)', raw_state());
put_state(null, array('enabled' => true, 'message' => 'new words', 'until' => $future + 60, 'set_by' => 'admin2', 'set_at' => time(), 'scope' => $W('report', array('awdpi'), array('1401'))));   // changed in between
penumbra_notice_save(array('notice' => null, 'maintenance' => $carry));
$r = raw_state();
ok($r['maintenance']['message'] === 'new words' && $r['maintenance']['until'] === $future + 60 && $r['maintenance']['set_by'] === 'admin2'
   && $r['maintenance']['scope'] === $W('report', array('awdpi'), array('1401')) && !isset($r['maintenance']['carry']),
   'carry: a window changed in between is written as it is now, its people with it', $r['maintenance']);

// ---------------------------------------------------------------------------
section('G. labels');
ok(penumbra_notice_scope_label($W('all', array())) === 'all reports', 'no list: as before');
ok(penumbra_notice_scope_label($W('tag', array('FIN'), array('jdoe', '1401'))) === 'tag FIN (only for jdoe, OUC 1401)', 'tag + people', penumbra_notice_scope_label($W('tag', array('FIN'), array('jdoe', '1401'))));
ok(penumbra_notice_scope_label($W('tag', array('FIN'), array('jdoe')), false) === 'tag FIN', '$withWho = false leaves them out');
ok(penumbra_notice_who_label(array('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h')) === 'a, b, c, d, e, f +2 more', 'a long list is cut');
$mm = function ($s, $here = false) use ($maint) { return strip_tags(penumbra_maint_admin_msg_html($maint($s), $here)); };
ok(strpos($mm($W('all', array())), 'Only admins can use Penumbra until') === 0, 'admin line: everyone, everything (as before)');
ok(strpos($mm($W('all', array(), array('jdoe'))), 'Penumbra is closed to jdoe until') === 0 && strpos($mm($W('all', array(), array('jdoe'))), 'Everyone else can use it.') !== false, 'admin line: people, everything', $mm($W('all', array(), array('jdoe'))));
ok(strpos($mm($W('conn', array('hr'))), 'Only admins can open or run reports on connection hr until') === 0, 'admin line: everyone, some reports (as before)');
ok(strpos($mm($W('conn', array('hr'), array('1401'))), 'Reports on connection hr are closed to OUC 1401 until') === 0, 'admin line: people, some reports', $mm($W('conn', array('hr'), array('1401'))));
ok(strpos($mm($W('report', array('awdpi'), array('jdoe'))), 'Report awdpi is closed to jdoe until') === 0 && substr($mm($W('report', array('awdpi'), array('jdoe'))), -12) === 'can open it.', 'admin line: one report names itself', $mm($W('report', array('awdpi'), array('jdoe'))));
ok(strpos($mm($W('conn', array('hr'), array('1401')), true), 'This report is closed to OUC 1401 until') === 0, 'admin line: on the report itself', $mm($W('conn', array('hr'), array('1401')), true));
ok(strpos(penumbra_maint_admin_msg_html($maint($W('all', array(), array('a<b')))), '<b') === false, 'the line is escaped');

// ---------------------------------------------------------------------------
section('H. system_notice.php');
$sn = file_get_contents($APP . DIRECTORY_SEPARATOR . 'system_notice.php');
$fn = lift($sn, array('pnb_notice_posted_who', 'pnb_notice_who_problem', 'pnb_notice_with_who', 'pnb_notice_form_posted', 'pnb_who_picker'));
if ($M === 6) $fn = patch_once($fn, "if (\$v === '') { \$bad[] = trim(\$e); continue; }", "if (\$v === '') { continue; }", 'mutant6');
if ($M === 7) $fn = patch_once($fn, "if (!isset(\$_POST[\$prefix . '_who_on'])) return 'keep';", "if (!isset(\$_POST[\$prefix . '_who_on'])) return null;", 'mutant7');
if ($M === 8) $fn = patch_once($fn, "if (\$live && array_key_exists('who', \$live['scope'])) \$scope['who'] = \$live['scope']['who'];", '', 'mutant8');
eval($fn);
$_POST = array('maint_who_on' => 'all', 'maint_who' => 'jdoe');
ok(pnb_notice_posted_who('maint') === null, 'Everyone ignores what is in the box');
$_POST = array('maint_who_on' => 'list', 'maint_who' => 'JDoe,1401,,jdoe');
$w = pnb_notice_posted_who('maint');
ok($w === array('who' => array('jdoe', '1401'), 'bad' => array()) && pnb_notice_who_problem($w) === '', 'a list that reads is taken', $w);
$_POST = array('maint_who_on' => 'list', 'maint_who' => 'jdoe,140,x@gmail.com');
$w = pnb_notice_posted_who('maint');
ok(strpos(pnb_notice_who_problem($w), '140, x@gmail.com') !== false, 'what does not read is named and refused, never dropped', pnb_notice_who_problem($w));
$_POST = array('maint_who_on' => 'list', 'maint_who' => '');
ok(pnb_notice_who_problem(pnb_notice_posted_who('maint')) !== '', 'an empty list is refused');
ok(pnb_notice_who_problem(null) === '', 'Everyone needs nothing');
// (sweep) A post with no People field (a page loaded before it, a script) keeps the live window's list: read as
// Everyone, an "Update window" from an old tab widened a lockout of some people to the whole campus.
$_POST = array('maint_message' => 'm');
$w = pnb_notice_posted_who('maint');
ok($w === 'keep' && pnb_notice_who_problem($w) === '', 'no People field at all: keep (and nothing to refuse)', $w);
$liveM = $maint($W('tag', array('FIN'), array('jdoe', '1401')));
ok(pnb_notice_with_who($W('all', array()), $w, $liveM) === $W('all', array(), array('jdoe', '1401')), '...the live list stays on what is posted', pnb_notice_with_who($W('all', array()), $w, $liveM));
ok(pnb_notice_with_who($W('all', array()), 'keep', $maint($W('all', array()))) === $W('all', array()) && pnb_notice_with_who($W('all', array()), 'keep', null) === $W('all', array()),
   '...and a live window for everyone (or none) stays for everyone');
ok(pnb_notice_with_who($W('all', array()), null, $liveM) === $W('all', array()), 'Everyone chosen: the list goes');
ok(pnb_notice_with_who($W('conn', array('hr')), array('who' => array('ab12'), 'bad' => array()), $liveM) === $W('conn', array('hr'), array('ab12')), 'a posted list replaces the live one');
// (sweep) A refused post is drawn again as posted: the typed list and the message were lost before
$_POST = array('maint_message' => '  down  ', 'maint_until' => '2026-12-12T10:00', 'maint_who_on' => 'list', 'maint_who' => 'jdoe,140,x@gmail.com');
$w = pnb_notice_posted_who('maint');
$f = pnb_notice_form_posted('maint', pnb_notice_with_who($W('all', array()), $w, null), $w);
ok($f['message'] === 'down' && $f['until'] === '2026-12-12T10:00' && $f['scope'] === $W('all', array(), array('jdoe')) && $f['typed'] === '140, x@gmail.com',
   'refused: message, end time, the list that read, and what did not read (for the box)', $f);
$_POST = array('notice_message' => 'n', 'notice_level' => 'warn');
$f = pnb_notice_form_posted('notice', $W('all', array()), 'keep');
ok($f['level'] === 'warn' && $f['typed'] === '' && $f['until'] === '', 'the notice card: its level; nothing typed', $f);
$h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); };
$pk = pnb_who_picker('maint', $W('all', array(), array('jdoe', '1401')), $h, '140, "x"');
ok(strpos($pk, 'name="maint_who" class="nm-who-val" value="jdoe,1401"') !== false && strpos($pk, '<option value="list" selected>') !== false && strpos($pk, 'class="nm-who" data-prefix="maint" hidden') === false,
   'the box: the list posted, the list chosen, shown');
ok(strpos($pk, 'value="140, &quot;x&quot;"') !== false, '...what did not read is back in the box, escaped');
ok(strpos($pk, 'aria-describedby="maintWhoHint maintWhoCount maintWhoNote"') !== false && strpos($pk, 'id="maintWhoNote" aria-live="polite"') !== false,
   '...the hint, the count and the note are the box\'s description; the note is spoken');
$pk = pnb_who_picker('notice', null, $h);
ok(strpos($pk, '<option value="all" selected>') !== false && strpos($pk, 'class="nm-who" data-prefix="notice" hidden') !== false && strpos($pk, 'value=""') !== false, 'Everyone: the box is hidden and empty');

// ---------------------------------------------------------------------------
section('I. wiring');
ok(substr_count($sn, "pnb_who_picker('notice'") === 1 && substr_count($sn, "pnb_who_picker('maint'") === 1, 'a People dropdown on each card');
ok(strpos($sn, "\$nWho = pnb_notice_posted_who('notice');") !== false && strpos($sn, "\$mWho = pnb_notice_posted_who('maint');") !== false, 'both halves read it');
ok(strpos($sn, 'js/penumbra_people.js') !== false && strpos($sn, 'css/penumbra_people.css') !== false, 'the app\'s own people search and pills');
ok(strpos($sn, "'Access control list (OUCs &amp; Unity IDs)'") === false && strpos($sn, 'Access control list (OUCs &amp; Unity IDs)') !== false, 'the option is named as asked');
$ix = file_get_contents($APP . DIRECTORY_SEPARATOR . 'index.php');
ok(strpos($ix, 'echo penumbra_maint_admin_msg_html($pnbMaintNow, $pnbMaintHere);') !== false, 'index.php: the admins\' maintenance line');
ok(strpos($ix, '$pnbNotice = penumbra_active_notice($pnbScopeCtx);') !== false, 'index.php: the notice asks with this request\'s person (the globals)');
$ch = file_get_contents($APP . DIRECTORY_SEPARATOR . 'penumbra_admin_chrome.php');
ok(strpos($ch, 'penumbra_maint_admin_msg_html($maint)') !== false, 'admin pages: the same line');
// (sweep) the server side of the post
ok(strpos($sn, "\$nScope = pnb_notice_with_who(\$nScope, \$nWho, \$state['notice']);") !== false && strpos($sn, "\$mScope = pnb_notice_with_who(\$mScope, \$mWho, \$state['maintenance']);") !== false,
   'both halves keep the live list when the post has no People field');
ok(strpos($sn, "\$nForm = pnb_notice_form_posted('notice', \$nScope, \$nWho);") !== false && strpos($sn, "\$mForm = pnb_notice_form_posted('maint', \$mScope, \$mWho);") !== false
   && strpos($sn, "pnb_who_picker('notice', \$nForm ? \$nForm['scope'] : (\$notice ? \$notice['scope'] : null), \$h, \$nForm ? \$nForm['typed'] : '')") !== false
   && strpos($sn, "pnb_who_picker('maint', \$mForm ? \$mForm['scope'] : (\$maint ? \$maint['scope'] : null), \$h, \$mForm ? \$mForm['typed'] : '')") !== false,
   'a refused post draws both cards from what was posted');
ok(strpos($sn, "json_encode(array('scope' => \$nScope))") !== false && strpos($sn, "json_encode(array('scope' => \$mScope))") !== false, 'the audit row keeps the whole list (the label names six)');
// (sweep) the box is the app's people helper: marks, "Did you mean", pasted lists, what a screen reader is told
ok(strpos($sn, 'pp = PP.box({') !== false && strpos($sn, "use: 'access', addr: PP.accessAddr") !== false, 'the picker: box() with the Access List\'s rules');
ok(strpos($sn, 'PP.accessParts(inp.value)') !== false && strpos($sn, 'PP.accessPaste(inp, e)') !== false, '...the Access List\'s own splitting of typed and pasted lists');
ok(strpos($sn, "inp.setAttribute('aria-activedescendant', prefix + 'WhoOpt' + on);") !== false, '...the highlighted row is announced');
ok(strpos($sn, "if (act !== 'save_notice' && act !== 'start_maintenance') { return; }") !== false && strpos($sn, 'e.submitter ? e.submitter.value') !== false,
   'sending: only Post / Start / Update read the list (never Clear or End)');
// (2026-12-11, noticemail) one function says whether a list is whole: for the post, and for "Send it by email"
ok(preg_match('/function whole\(b\) \{\s*if \(!b \|\| !b\.on\(\)\) \{ return true; \}\s*if \(b\.flush\(\)\) \{\s*if \(b\.count\(\)\) \{ return true; \}\s*b\.say\(\'Add at least one Unity ID or OUC, or choose Everyone\.\'\);\s*\}\s*b\.focus\(\);\s*return false;\s*\}/', $sn)
   && strpos($sn, 'if (!whole(b)) { e.preventDefault(); return; }') !== false,
   '...text still typed, or an empty list, stops the post by the box');
ok(strpos($sn, "data-live=\"' . \$h(json_encode(penumbra_notice_scope_clean(\$maint['scope']))) . '\"'") !== false && strpos($sn, "maintChanged(f) && !confirm('Change the live maintenance window? '") !== false,
   '...changing a live window\'s reports or people asks first');
ok(strpos($sn, "if (e.key === 'Enter' && t && t.tagName === 'INPUT' && !/^(submit|button|reset|image)$/i.test(t.type)) { e.preventDefault(); }") !== false,
   '...Enter in a one-line box never presses a card\'s first button (End maintenance now)');
ok(strpos($sn, "if ((e.key === ',' || e.key === ';') && on < 0 && inp.selectionStart === inp.value.length) {") !== false && strpos($sn, "if (/[,;]\\s*$/.test(inp.value))") === false,
   '...a comma ends an entry only when typed at its end (deleting text never adds one)');
ok(strpos($sn, 'on = exact;') !== false && strpos($sn, 'on = hits.length ? 0 : -1;') === false, '...no row is chosen for you but a Unity ID typed whole (jdoe2 sorts before jdoe)');
ok(strpos($sn, 'if (!list.hidden && shownFor === t) { say(pickWords(t)); return; }') !== false, '...Enter on part of a name, its people shown, adds nobody');
ok(strpos($sn, "sel.addEventListener('change', function () { wrap.hidden = !isOn(); });") !== false, '...the People dropdown keeps the focus (arrow keys change it)');
ok(strpos($sn, "if (isOuc(e) && src !== 'saved') { describeOuc(e); }") !== false && strpos($sn, "box.addEventListener('mouseover', aboutOuc);") !== false,
   '...a saved list\'s OUCs are described when pointed at, not 300 requests on load');
ok(strpos($sn, "mb_strimwidth(penumbra_notice_scope_label(\$nScope), 0, 90, '...', 'UTF-8')") !== false, 'NOTICE_SET: a long label never cuts the message out of the row');
$MON = $opt['monitor'] !== '' ? $opt['monitor'] : 'D:\\Utilities\\PHP_penumbra\\penumbra_monitor.php';
if (!is_file($MON)) $MON = '\\\\oitras.oit.ncsu.edu\\d$\\Utilities\\PHP_penumbra\\penumbra_monitor.php';
$mon = is_file($MON) ? file_get_contents($MON) : '';
$monAt = strpos($mon, '// Rule 2: carry the maintenance record through untouched.');
ok($monAt !== false && strpos($mon, "'carry'   => true,", $monAt) !== false && strpos($mon, "'carry'   => true,", $monAt) < strpos($mon, 'penumbra_notice_save($save)', $monAt),
   'the watchdog marks its copy as a carry (' . $MON . ')');
$tg = file_get_contents($APP . DIRECTORY_SEPARATOR . 'tags_admin.php');
ok(strpos($tg, "'the people it lists (' . penumbra_notice_who_label(\$mAct['scope']['who']) . ')' : 'non-admins';") !== false
   && strpos($tg, "(\$uMaint ? ' (' . \$mWho . ' cannot open or run '") !== false, 'Tags tool: a rename under a window for some people names them, not "non-admins"');
$q = file_get_contents($APP . DIRECTORY_SEPARATOR . 'query.php');
$qWho = strpos($q, "if (!empty(\$isAdmin) || !\$pnbMtNow || !penumbra_notice_who_matches(\$pnbMtNow['scope'])) \$pnbMtType = '';");
$qTag = strpos($q, 'SELECT TAG FROM PENUMBRA_REPORT_TAGS WHERE REPORT_ID = :rid');
ok($qWho !== false && $qTag !== false && $qWho < $qTag, 'query.php: no tag lookup for an admin or someone the window does not list');

if ($opt['control']) { section('control'); ok(false, 'control: a deliberately false assertion (must FAIL)'); }

echo "\nSUMMARY  pass=$PASS  fail=$FAIL\n";
exit($FAIL ? 1 : 0);
