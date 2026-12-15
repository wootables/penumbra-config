<?php
// Nightly check of Verified reports: the pure plan, the flags, the four mails. php test_nightly.php <app dir>
$app = isset($argv[1]) ? $argv[1] : 'app';
$GLOBALS['allowedUsers'] = array('bplimon');
if (is_file("$app/penumbra_email_shell.php")) require_once "$app/penumbra_email_shell.php";
require_once "$app/penumbra_verified.php";
$pass = 0; $fail = 0;
function ok($c, $n) { global $pass, $fail; if ($c) $pass++; else { $fail++; echo "FAIL  $n\n"; } }
$D = 86400; $now = strtotime('2026-12-13 06:00');
$ppl = function ($o, $r, $author = '') { $a = array(array('uid' => 'own', 'role' => 'owner', 'must' => $author !== 'own', 'ok' => $o));
    foreach ($r as $u => $okk) $a[] = array('uid' => $u, 'role' => 'reviewer', 'must' => $author !== $u, 'ok' => $okk); return $a; };
$S = function ($state, $people, $x = array()) { return array_merge(array('state' => $state, 'people' => $people, 'waiting' => array(), 'author' => 'own', 'due' => '', 'due_soon' => false), $x); };
$P = function ($in) use ($now) { return penumbraVerifyNightlyPlan($in, $now); };
$kinds = function ($p) { return implode(',', array_map(function ($s) { return $s['kind']; }, $p['send'])); };

// flags
ok(penumbraVerifyFlags('g2,p1,s,x') === array('g' => 2, 'p' => 1, 's' => true, 'x' => true), 'flags parse');
ok(penumbraVerifyFlags('') === array('g' => 0, 'p' => 0, 's' => false, 'x' => false), 'flags empty');
ok(penumbraVerifyFlags(' P3 , junk, g1') === array('g' => 1, 'p' => 3, 's' => false, 'x' => false), 'flags loose');
ok(penumbraVerifyFlagsText(penumbraVerifyFlags('x,s,p2,g1')) === 'g1,p2,s,x', 'flags round trip, fixed order');
ok(strlen(penumbraVerifyFlagsText(array('g' => 99, 'p' => 99, 's' => true, 'x' => true))) <= 20, 'flags fit the column');

// none / verified and quiet
$p = $P(array('status' => $S('none', array()), 'gone' => array(), 'flags' => 'g1,p2'));
ok($p['flags'] === '' && !$p['send'] && !$p['warn'], 'not in the scheme: nothing, flags end');
$v = $S('verified', $ppl(false, array('rev' => true), 'own'));
$p = $P(array('status' => $v, 'gone' => array(), 'flags' => 'p2,x'));
ok($p['flags'] === '' && !$p['send'], 'verified: old reminder and expired flags dropped');

// (vfytop10 #5) since when it waits
$T0 = $now - 240 * $D;
$ps = penumbraVerifyPendingSince($T0, true, array('first' => false, 'waiting' => array('r2')), array(array('uid' => 'r1', 'added_at' => date('Y-m-d H:i', $T0 - 9 * $D)), array('uid' => 'r2', 'added_at' => date('Y-m-d H:i', $now - 2 * $D))));
ok(abs($ps['since'] - ($now - 2 * $D)) < 61 && $ps['change'] === false, 'a reviewer added after the change waits from the day they were added');
$ps = penumbraVerifyPendingSince($T0, true, array('first' => false, 'waiting' => array('r1')), array(array('uid' => 'r1', 'added_at' => date('Y-m-d H:i', $T0 - 9 * $D))));
ok($ps['since'] === $T0 && $ps['change'] === true, 'a reviewer listed before the change waits from the change');
$ps = penumbraVerifyPendingSince($T0, false, array('first' => true, 'waiting' => array('own')), array(array('uid' => 'r1', 'added_at' => '')));
ok($ps['since'] === $T0 && $ps['change'] === false, 'waits on the owner alone: the record\'s date, no "was changed"');
// (vfytop10 #6) the owner left
$p = $P(array('status' => $S('verified', $ppl(true, array('rev' => true))), 'gone' => array('own'), 'flags' => ''));
ok($kinds($p) === 'gone' && $p['send'][0]['to'] === array('rev') && $p['send'][0]['owner'] === 'own' && $p['warn'][0]['owner'] === 'own', 'owner left: the plan says it is the owner');
$p = $P(array('status' => $S('verified', $ppl(true, array('rev' => true, 'r2' => true))), 'gone' => array('rev'), 'flags' => ''));
ok($p['send'][0]['owner'] === '' && $p['warn'][0]['owner'] === '', 'reviewer left: not the owner');
if (function_exists('penumbra_email_open')) {
    $m = penumbraVerifyMail('gone', 'T', 'rpt', array('gone' => 'Olive Owner', 'owner' => 'Olive Owner', 'others' => ''));
    ok(strpos($m['subject'], 'The owner has left') !== false && strpos($m['html'], 'new owner') !== false && strpos($m['html'], 'removes') === false && strpos($m['html'], 'is a reviewer') === false, 'owner left: its own mail, no "remove the reviewer"');
}
// (vfytop10 #7) one person alone
$p = $P(array('status' => $S('pending', array(array('uid' => 'rev', 'role' => 'reviewer', 'must' => true, 'ok' => true)), array('lone' => true)), 'gone' => array(), 'flags' => ''));
ok(count($p['warn']) === 1 && $p['warn'][0]['kind'] === 'lone' && empty($p['send']), 'one person alone: said on Health, nobody mailed');

// gone
$p = $P(array('status' => $v, 'gone' => array('rev'), 'flags' => ''));
ok($kinds($p) === 'gone' && $p['send'][0]['to'] === array('own') && $p['send'][0]['gone'] === array('rev') && $p['flags'] === 'g1', 'reviewer left: owner told');
ok(count($p['warn']) === 1 && $p['warn'][0]['kind'] === 'gone', 'reviewer left: health');
$p = $P(array('status' => $v, 'gone' => array('rev'), 'flags' => 'g1'));
ok(!$p['send'] && $p['flags'] === 'g1' && count($p['warn']) === 1, 'reviewer left: told once, health stays');
$v2 = $S('verified', $ppl(true, array('rev' => true, 'r2' => true), 'zz'));
$p = $P(array('status' => $v2, 'gone' => array('rev', 'r2'), 'flags' => 'g1'));
ok($kinds($p) === 'gone' && $p['flags'] === 'g2' && $p['send'][0]['to'] === array('own'), 'a second one left: told again');
$p = $P(array('status' => $v2, 'gone' => array(), 'flags' => 'g2'));
ok($p['flags'] === '' && !$p['send'] && !$p['warn'], 'nobody gone any more: flag ends');
$p = $P(array('status' => $v2, 'gone' => null, 'flags' => 'g2'));
ok($p['flags'] === 'g2' && !$p['send'] && !$p['warn'], 'directory unread: flag kept, nothing decided');
$p = $P(array('status' => $v2, 'gone' => array('own', 'rev', 'r2'), 'flags' => ''));
ok(!$p['send'] && $p['flags'] === 'g3' && count($p['warn']) === 1, 'everyone left: nobody to mail, health only');
$p = $P(array('status' => $v2, 'gone' => array('stranger'), 'flags' => ''));
ok(!$p['send'] && $p['flags'] === '', 'a gone id that is not one of its people is ignored');
$p = $P(array('status' => $v2, 'gone' => array('own'), 'flags' => ''));
ok($kinds($p) === 'gone' && $p['send'][0]['to'] === array('rev', 'r2'), 'owner left: reviewers told');

// reminders
$pe = $S('pending', $ppl(false, array('rev' => false), 'own'), array('waiting' => array('rev')));
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => $now - 6 * $D));
ok(!$p['send'] && $p['flags'] === '', 'pending 6 days: quiet');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => $now - 7 * $D));
ok($kinds($p) === 'remind' && $p['send'][0]['to'] === array('rev') && $p['send'][0]['days'] === 7 && $p['flags'] === 'p1', 'pending 7 days: first reminder');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p1', 'pending_since' => $now - 8 * $D, 'notified_at' => $now - $D));
ok(!$p['send'] && $p['flags'] === 'p1', 'reminded yesterday: quiet');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p1', 'pending_since' => $now - 21 * $D, 'notified_at' => $now - 14 * $D));
ok($kinds($p) === 'remind' && $p['flags'] === 'p2', 'day 21: second');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p2', 'pending_since' => $now - 35 * $D, 'notified_at' => $now - 14 * $D));
ok($kinds($p) === 'remind' && $p['flags'] === 'p3', 'day 35: third');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p3', 'pending_since' => $now - 48 * $D, 'notified_at' => $now - 13 * $D));
ok(!$p['send'] && $p['flags'] === 'p3' && !$p['warn'], 'after three: no more mail, not yet stalled');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p3', 'pending_since' => $now - 49 * $D, 'notified_at' => $now - 14 * $D));
ok(!$p['send'] && count($p['warn']) === 1 && $p['warn'][0]['kind'] === 'stalled' && $p['warn'][0]['days'] === 49, 'day 49: stalled, for health');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => $now - 60 * $D));
ok($kinds($p) === 'remind' && $p['flags'] === 'p1', 'first seen late: one reminder');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p1', 'pending_since' => $now - 61 * $D, 'notified_at' => $now - $D));
ok(!$p['send'], 'catching up: not one a night');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p1', 'pending_since' => $now - 66 * $D, 'notified_at' => $now - 6 * $D));
ok($kinds($p) === 'remind' && $p['flags'] === 'p2', 'catching up: six days apart');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p3', 'pending_since' => $now - 2 * $D, 'notified_at' => $now - 20 * $D));
ok(!$p['send'] && $p['flags'] === '', 'a newer change: the count starts again');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => 'p3', 'pending_since' => $now - 8 * $D, 'notified_at' => $now - 20 * $D));
ok($kinds($p) === 'remind' && $p['flags'] === 'p1', 'a newer change, 8 days old: first reminder again');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => null));
ok(!$p['send'] && $p['flags'] === '', 'pending since unknown: quiet');
$p = $P(array('status' => $pe, 'gone' => array('rev'), 'flags' => 'g1', 'pending_since' => $now - 30 * $D));
ok(!$p['send'] && count($p['warn']) === 2 && $p['warn'][1]['kind'] === 'stuck', 'waits only on someone who left: no reminder, stuck');
$pe2 = $S('pending', $ppl(false, array('rev' => false, 'r2' => false), 'own'), array('waiting' => array('rev', 'r2')));
$p = $P(array('status' => $pe2, 'gone' => array('rev'), 'flags' => 'g1', 'pending_since' => $now - 9 * $D));
ok($kinds($p) === 'remind' && $p['send'][0]['to'] === array('r2'), 'reminder skips the one who left');
$p = $P(array('status' => $pe2, 'gone' => array('rev'), 'flags' => '', 'pending_since' => $now - 9 * $D));
ok($kinds($p) === 'gone,remind' && $p['flags'] === 'g1,p1', 'left and waiting on the same night: both');

// (vfysweep) reviewers who can no longer open the report; and what a reminder may say
$p = $P(array('status' => $pe2, 'gone' => array(), 'blocked' => array('rev'), 'flags' => '', 'pending_since' => $now - 9 * $D));
ok($kinds($p) === 'remind' && $p['send'][0]['to'] === array('r2') && $p['warn'][0]['kind'] === 'noview' && $p['warn'][0]['who'] === array('rev'), 'cannot open it: not reminded, said on health');
$p = $P(array('status' => $pe, 'gone' => array(), 'blocked' => array('rev'), 'flags' => '', 'pending_since' => $now - 9 * $D));
ok(!$p['send'] && count($p['warn']) === 2 && $p['warn'][1]['kind'] === 'stuck', 'waits only on someone who cannot open it: stuck');
$p = $P(array('status' => $pe, 'gone' => array(), 'blocked' => array('stranger'), 'flags' => '', 'pending_since' => $now - 9 * $D));
ok($kinds($p) === 'remind' && !$p['warn'], 'a blocked id that is not one of its people is ignored');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => $now - 9 * $D));
ok($p['send'][0]['changed'] === false && $p['send'][0]['author'] === '' && $p['send'][0]['days'] === 9, 'no change on record: the reminder names no author');
$p = $P(array('status' => $pe, 'gone' => array(), 'flags' => '', 'pending_since' => $now - 9 * $D, 'since_change' => true));
ok($p['send'][0]['changed'] === true && $p['send'][0]['author'] === 'own', 'a change on record: it does');

// expired / soon
$ex = $S('expired', $ppl(true, array('rev' => true), 'zz'), array('due' => '2026-12-01'));
$p = $P(array('status' => $ex, 'gone' => array(), 'flags' => 's'));
ok($kinds($p) === 'expired' && $p['send'][0]['to'] === array('own', 'rev') && $p['send'][0]['due'] === '2026-12-01' && $p['flags'] === 'x', 'expired: told once, soon flag ends');
$p = $P(array('status' => $ex, 'gone' => array(), 'flags' => 'x'));
ok(!$p['send'] && $p['flags'] === 'x', 'expired: not again');
$ex2 = $S('expired', $ppl(false, array('rev' => true), 'own'), array('due' => '2026-12-01'));
$p = $P(array('status' => $ex2, 'gone' => array(), 'flags' => ''));
ok($p['send'][0]['to'] === array('rev'), 'expired: only those whose approval counts');
$p = $P(array('status' => $ex2, 'gone' => array('rev'), 'flags' => 'g1'));
ok(!$p['send'] && $p['flags'] === 'g1,x', 'expired, the only approver left: no mail');
$so = $S('verified', $ppl(false, array('rev' => true), 'own'), array('due' => '2027-01-05', 'due_soon' => true));
$p = $P(array('status' => $so, 'gone' => array(), 'flags' => ''));
ok($kinds($p) === 'soon' && $p['send'][0]['to'] === array('rev') && $p['flags'] === 's', 'due soon: told once');
$p = $P(array('status' => $so, 'gone' => array(), 'flags' => 's'));
ok(!$p['send'] && $p['flags'] === 's', 'due soon: not again');
$p = $P(array('status' => $v, 'gone' => array(), 'flags' => 's'));
ok($p['flags'] === '', 'approved again: soon flag ends, so next year tells again');
$p = $P(array('status' => $so, 'gone' => null, 'flags' => 'g1'));
ok($kinds($p) === 'soon' && $p['flags'] === 'g1,s', 'directory unread: other notices still go');

// mails
if (function_exists('penumbra_email_open')) {
    $m = penumbraVerifyMail('remind', 'My <b>Report</b>', 'rpt', array('who' => 'Jane Doe', 'days' => 21));
    ok(strpos($m['subject'], 'Still waiting for your review: My Report') !== false && strpos($m['html'], 'has waited 21 days for your approval') !== false && strpos($m['html'], 'Jane Doe') === false && strpos($m['html'], 'id=rpt&amp;verify=1') !== false || strpos($m['html'], 'id=rpt&verify=1') !== false, 'ML remind');
    $m = penumbraVerifyMail('remind', 'T', 'rpt', array());
    ok(strpos($m['html'], ' still waits for your approval') !== false && strpos($m['html'], 'was changed') === false, 'ML remind without a name or days: no change is claimed');
    $m = penumbraVerifyMail('remind', 'T', 'rpt', array('who' => 'Jane Doe', 'days' => 21, 'changed' => true));
    ok(strpos($m['html'], 'was changed by Jane Doe and has waited 21 days for your approval') !== false, 'ML remind after a change on record');
    $m = penumbraVerifyMail('remind', 'T', 'rpt', array('days' => 1));
    ok(strpos($m['html'], ' has waited 1 day for your approval') !== false && strpos($m['html'], 'was changed') === false, 'ML remind, first review, one day');
    $m = penumbraVerifyMail('soon', 'T', 'rpt', array('due' => 'January 5, 2027'));
    ok(strpos($m['subject'], 'Review due soon: T') !== false && strpos($m['html'], 'runs out on January 5, 2027') !== false && strpos($m['html'], 'Still correct') !== false, 'ML soon');
    $m = penumbraVerifyMail('expired', 'T', 'rpt', array('due' => 'December 1, 2026'));
    ok($m['subject'] === '[Penumbra] Review due: T' && strpos($m['html'], 'ran out on December 1, 2026') !== false, 'ML expired');
    $m = penumbraVerifyMail('gone', 'T', 'rpt', array('gone' => 'Jane Doe'));
    ok(strpos($m['subject'], 'A reviewer has left: T') !== false && strpos($m['html'], 'Jane Doe is a reviewer') !== false && strpos($m['html'], 'Their approval cannot') !== false, 'ML gone, one');
    $m = penumbraVerifyMail('gone', 'T', 'rpt', array('gone' => 'Jane Doe and Al <i>Roe</i>', 'many' => true));
    ok(strpos($m['html'], 'are reviewers') !== false && strpos($m['html'], '<i>Roe') === false, 'ML gone, two, escaped');
    $m = penumbraVerifyMail('removed', 'T', 'rpt', array('who' => 'A'));
    ok(strpos($m['subject'], 'no longer a reviewer') !== false, 'ML removed still the fallback');
    foreach (array('remind', 'soon', 'expired', 'gone') as $k) { $m = penumbraVerifyMail($k, 'T', 'rpt', array()); ok(strpos($m['html'], "\xE2\x80\x94") === false && strlen($m['html']) > 400, "ML $k: whole, no em-dash"); }
} else echo "(no email shell: mail checks skipped)\n";
echo "nightly: $pass passed, $fail failed\n";
exit($fail ? 1 : 0);
