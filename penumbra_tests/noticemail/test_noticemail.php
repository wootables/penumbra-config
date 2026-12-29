<?php
/**
 * NOTICE BY EMAIL SUITE, the PHP part (2026-12-11, noticemail).
 *
 * The Notice tool's second page (notice_email.php) picks people by what they did or may do in Penumbra, writes them a
 * message and mails it. Pinned here, from the SHIPPED files:
 *
 *   A. penumbra_audience.php, the steps as posted: what is refused, what still waits, the caps, the window, the link
 *      another page hands a list over with.
 *   B. who each step comes to, the real SQL run on a made-up campus (world.php, SQLite).
 *   C. steps together: add / keep only / leave out, one person under two names, one mailbox once.
 *   D. nobody is mailed by accident: an unfinished or unread step, people who left, accounts that are not people; and
 *      named(), the second look the send takes.
 *   E. what the pickers offer, each part on its own.
 *   F. penumbra_notice_mail.php, the message: what is asked for, the markup, what cannot get through it.
 *   G. the card and the envelope: the app's shell with one change, the shared email's From line, the headers.
 *   H. the sending: a few at a time, stopped, the relay down, a request that died, nobody twice.
 *   I. the ways in: the tabs, the Notice page's button, Platform Metrics' links; the gate's place in the page.
 *
 * The page itself, its answers over HTTP and the clicking are page.py's.
 *
 *   php -n -d extension_dir=ext -d extension=php_mbstring.dll -d extension=php_pdo_sqlite.dll test_noticemail.php --app=<dir> [--control]
 * EXPECTED: see run.py. No Oracle and no mail: the mail server is a function, the sends are kept in a temp folder.
 */
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { if (!(error_reporting() & $no)) return false; throw new ErrorException($str, 0, $no, $file, $line); });

$opt = array('app' => '', 'control' => false);
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--app=') === 0) $opt['app'] = rtrim(substr($a, 6), '/\\');
    elseif ($a === '--control') $opt['control'] = true;
}
if ($opt['app'] === '') { fwrite(STDERR, "--app=<dir> is required\n"); exit(2); }
if (!function_exists('mb_substr') || !class_exists('Pdo\Sqlite')) { fwrite(STDERR, "mbstring and pdo_sqlite are needed (see run.py)\n"); exit(2); }
$APP = $opt['app'];

$PASS = 0; $FAIL = 0;
function ok($name, $cond, $info = null) {
    global $PASS, $FAIL;
    if ($cond) { $PASS++; return; }
    $FAIL++;
    echo "  FAIL  $name", $info === null ? '' : '   got ' . substr(json_encode($info, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR), 0, 600), "\n";
}
function same($name, $want, $got) { ok($name, $want === $got, $got); }
function section($t) { echo "$t\n"; }

require_once __DIR__ . '/pnblift_path.php';
foreach (pnb_lift("$APP/db_connection.php", array('penumbraWildcardMatch', 'penumbraReportPatternTooBroad', 'penumbraNormalizeGrants', 'penumbraAuthListIsPublic', 'penumbraParseSchedulerRecipients',
    'penumbraUnityEmail', 'penumbraAsPersonEmail')) as $c) eval($c);
eval(pnb_lift("$APP/report_auth.php", 'extractAuthIdentifier'));
require __DIR__ . '/world.php';
require "$APP/penumbra_audience.php";
require "$APP/penumbra_notice_mail.php";
require "$APP/penumbra_maintenance.php";
$allowedUsers = array('ADM', 'owner2');
$STATE = sys_get_temp_dir() . '/pnb_noticemail_' . getmypid();
mkdir($STATE);
ini_set('log_errors', '1');
ini_set('error_log', "$STATE/error.log");   // the failures made on purpose; goes with the folder
$config = array('maintenance_state_dir' => $STATE);
register_shutdown_function(function () use ($STATE) {
    foreach (array_merge(glob("$STATE/penumbra_notice_mail/*") ?: array(), glob("$STATE/*.*") ?: array()) as $f) @unlink($f);
    @rmdir("$STATE/penumbra_notice_mail"); @rmdir($STATE);
});

/** The campus's grants, in the config's own shape. */
function grants() {
    $c = array('user_grants' => array('JDoe' => array(array('reports' => 'ORI_*')), 'bob' => array(array('tag' => 'FINANCE')),
        'cat' => array(array('sql' => 'fin'), array('sql' => 'ieprd', 'tables' => array('PEOPLE'))), 'bad' => array(array('reports' => '*'))));
    $o = array();
    foreach (array_keys($c['user_grants']) as $u) { $g = penumbraNormalizeGrants($c, $u); if ($g['sql'] || $g['reports'] || $g['tags']) $o[strtolower($u)] = $g; }
    return $o;
}
function aud(array $cfg = array()) {
    return new PenumbraAudience('w_query', $cfg + array('admins' => array('adm', 'owner2'), 'grants' => grants(), 'now' => W_NOW, 'system' => array('__HOME__', 'penumbra_log'),
        'tables' => array('fin' => array('LEDGER'), 'ieprd' => array('PEOPLE', 'AWARDS')),
        'refs' => function ($cat) {
            $l = array('conn' => 'fin', 'table' => 'LEDGER');
            return array(1 => array($l), 2 => array(array('conn' => '?', 'table' => 'WORD')), 3 => array(array('conn' => 'ieprd', 'table' => 'AWARDS'), $l), 4 => array(array('conn' => 'ieprd', 'table' => 'PEOPLE')));
        }));
}
/** One step, short: 'visited report budget,ORI_* all', 'keep dir ouc 14'. ~ is a space inside a value. */
function st($s) {
    $w = explode(' ', $s);
    $o = array('do' => in_array($w[0], array('add', 'keep', 'drop'), true) ? array_shift($w) : 'add');
    $o['who'] = array_shift($w);
    if (!in_array($o['who'], array('admin', 'people'), true)) $o['of'] = array_shift($w);
    if ($o['who'] === 'visited') $o['win'] = $w && preg_match('/^(all|24h|\d+d)$/', end($w)) ? preg_replace('/^(\d+)d$/', '$1', array_pop($w)) : '90';
    $o['vals'] = $w ? explode(',', str_replace('~', ' ', implode(' ', $w))) : array();
    return $o;
}
function ask(...$steps) { return aud()->run(penumbraAudienceClean(array_map('st', $steps))); }
/** Who they come to, as one sorted line. */
function who(...$steps) { $k = array_map('strval', array_keys(ask(...$steps)['people'])); sort($k, SORT_STRING); return implode(' ', $k); }

/* ------------------------------------------------------------------------------------------------------------------ */
section('A. The steps as posted');
$c = penumbraAudienceClean(array('steps' => array(array('do' => 'drop', 'who' => 'admin'), array('do' => 'drop', 'who' => 'ADMIN '), array('who' => 'admin'), array('do' => 'exclude', 'who' => 'admin'))));
same('the first step always adds; one that says nothing adds too', array('add', 'drop', 'add'), array_slice(array_column($c, 'do'), 0, 3));
same('...and one that says something else does nothing', array(false, false, false, true), array_map(function ($s) { return isset($s['bad']); }, $c));
same('a group is read without its capitals or spaces', 'admin', $c[1]['who']);
foreach (array('nobody named' => array('who' => 'everybody'), 'no choice' => array('who' => 'visited'), 'a choice of another group' => array('who' => 'owner', 'of' => 'site'), 'not a step' => 'x') as $n => $s) {
    $c = penumbraAudienceClean(array($s));
    ok("$n: refused, not guessed", isset($c[0]['bad']), $c);
}
same('a list that is no list is no steps', array(), penumbraAudienceClean('x'));
$c = penumbraAudienceClean(array_fill(0, 14, array('who' => 'admin')));
same('at most twelve steps; the thirteenth is not cut off in silence', array(14, false, true, true), array(count($c), isset($c[11]['bad']), isset($c[12]['bad']), isset($c[13]['bad'])));
$c = penumbraAudienceClean(array(array('who' => 'visited', 'of' => 'report', 'vals' => array(' ', "\xff", str_repeat('x', 201), array('y'), 7))))[0];
same('values that are not text are left out, one that is too long is said', array(array('7'), array(str_repeat('x', 40) . '...')), array($c['vals'], $c['off']));
same('a step with no value waits for one', 'vals', penumbraAudienceClean(array(array('who' => 'visited', 'of' => 'report')))[0]['wait']);
ok('one that needs none does not', !isset(penumbraAudienceClean(array(array('who' => 'visited', 'of' => 'any')))[0]['wait']));
$many = function ($who, $of, $n) { $c = penumbraAudienceClean(array(array('who' => $who, 'of' => $of, 'vals' => array_map(function ($i) { return "u$i"; }, range(1, $n)))))[0]; return isset($c['bad']) ? $c['bad'] : count($c['vals']); };
same('300 values in a step, and no more: a list that was cut would leave out nobody it was asked to', array(300, 'One step takes at most 300 of these, and this one has 301.'), array($many('visited', 'tag', 300), $many('visited', 'tag', 301)));
same('3,000 in a pasted list, or of reports', array(3000, 3000, 'One step takes at most 3,000 of these, and this one has 3,500.'), array($many('people', '', 3000), $many('visited', 'report', 3000), $many('people', '', 3500)));
$vals = function ($who, $of, $v) { return penumbraAudienceClean(array(array('who' => $who, 'of' => $of, 'vals' => $v)))[0]['vals']; };
same('people: addresses, names with addresses, capitals', array('jdoe', 'bob', 'x@duke.edu', '14'), $vals('people', '', array('JDoe', 'Jane <jdoe@ncsu.edu>', 'bob@NCSU.edu', 'X@duke.edu', '14')));
same('an OUC has 2, 4 or 6 digits', array('14', '1401', '140101'), $vals('dir', 'ouc', array('14', '1', '1401', '140', '140101', 'x')));
$r = aud()->run(penumbraAudienceClean(array(array('who' => 'dir', 'of' => 'ouc', 'vals' => array('14', '140', 'x')), array('do' => 'drop', 'who' => 'dir', 'of' => 'ouc', 'vals' => array('140')))));
same('...what can be none is said; with nothing else in the step, it is not finished', array(array('140', 'x'), 'Nothing here can be read: 140.', false), array($r['steps'][0]['miss'], $r['steps'][1]['bad'], $r['ready']));
same('tags are stored in capitals', array('FINANCE'), $vals('visited', 'tag', array('finance', 'Finance ')));
same('a table keeps its connection', array('fin:LEDGER', 'LEDGER'), $vals('visited', 'table', array('FIN: ledger', 'ledger')));
same('a report ID keeps its capitals', array('budget', 'BUDGET'), $vals('visited', 'report', array('budget', 'BUDGET')));
$win = function ($s) { return penumbraAudienceWindow($s); };
same('no window is 90 days', array('win' => '90'), $win(array()));
same('windows that are none are 90 days', array('90', '90', '90', '90'), array_map(function ($w) use ($win) { return $win(array('win' => $w))['win']; }, array('0', '3661', "1'", '-5')));
same('windows as Metrics writes them', array('24h', 'all', '7', '45'), array_map(function ($w) use ($win) { return $win(array('win' => $w))['win']; }, array('24H', 'all', '07', 45)));
same('two days the wrong way round', array('win' => 'custom', 'from' => '2026-01-02', 'to' => '2026-02-01'), $win(array('win' => 'custom', 'from' => '2026-02-01', 'to' => '2026-01-02')));
same('a day that does not exist is a day still to pick', array('win' => 'custom', 'from' => '', 'to' => '2026-02-01'), $win(array('win' => 'custom', 'from' => '2026-02-30', 'to' => '2026-02-01')));
$c = penumbraAudienceClean(array(array('who' => 'visited', 'of' => 'any', 'win' => 'custom', 'from' => '2026-02-01')))[0];
ok('...and the step waits for it: never a window nobody asked for', isset($c['wait']) && $c['wait'] === 'days' && $c['win'] === 'custom', $c);
same('the window: calendar days, today counted', array(' AND a.TIMESTAMP >= TRUNC(SYSDATE)-0', ' AND a.TIMESTAMP >= TRUNC(SYSDATE)-29', ' AND a.TIMESTAMP >= SYSDATE-1', ''),
    array_map(function ($w) { return penumbraAudienceWindowSql(array('win' => $w)); }, array('1', '30', '24h', 'all')));
$odd = "\u{e9}?>~\u{ff}\u{fe}";
$back = function ($h) { return json_decode(base64_decode(strtr(substr($h, strlen('notice_email.php#a=')), '-_', '+/')), true); };
$h = penumbraAudienceHref(array(1 => array('who' => 'people', 'vals' => array($odd))), array('text' => 'a b'));
ok('a list in a link: nothing a web address would change', (bool)preg_match('/^notice_email\.php#a=[A-Za-z0-9_-]+$/', $h), $h);
same('...and it reads back', array('steps' => array(array('who' => 'people', 'vals' => array($odd))), 'msg' => array('text' => 'a b')), $back($h));
ok('no message, no msg', !array_key_exists('msg', $back(penumbraAudienceHref(array()))));

/* ------------------------------------------------------------------------------------------------------------------ */
section('B. Who a step comes to');
same('visitors of a report in 90 days: the first minutes of the 90th day are in, the day before is out', 'bob jdoe', who('visited report budget'));
same('...with the day before', 'bob cat jdoe', who('visited report budget 91d'));
same('...ever', 'bob cat jdoe', who('visited report budget all'));
same('an ID that differs in its capitals is another report', 'owner1', who('visited report BUDGET'));
same('an ID in capitals nobody used takes the one it can mean', 'gone1 gone2', who('visited report ori_PROPS all'));
same('a pattern', 'gone1 gone2 stud', who('visited report ORI_* all'));
same('visitors of any report: the home page is not one, a deleted report was', 'bob cat gone1 gone2 jdoe late owner1 stud', who('visited any all'));
same('visitors of anything: the home page and the tools too', 'adm bob cat gone1 gone2 homer jdoe late owner1 stud', who('visited site all'));
same('...in 24 hours', 'owner1', who('visited site 24h'));
same('...today', 'owner1', who('visited site 1d'));
same('...today and yesterday', 'homer late owner1', who('visited site 2d'));
same('visitors by tag: a report seen on a dashboard was seen', 'bob cat jdoe stud', who('visited tag FINANCE all'));
same('visitors by connection', 'gone1 gone2 stud', who('visited conn ieprd all'));
same('visitors by table, the connection named', 'bob cat jdoe stud', who('visited table fin:LEDGER all'));
same('...or not', 'bob cat jdoe stud', who('visited table ledger all'));
same('...or a pattern', 'gone1 gone2 stud', who('visited table ieprd:* all'));
same('a table of that name on another connection is not it', '', who('visited table ieprd:LEDGER all'));
same('owners', 'gone1 owner1 owner2', who('owner any'));
same('owners of one', 'owner1', who('owner report budget'));
same('on an access list: people, and an OUC as the people in it', 'cat ext@duke.edu jdoe', who('access any'));
same('...the active people of the OUC only', 'cat', who('access report ORI_props'));
same('...and what lets nobody in is nobody: no 140@ncsu.edu', '', who('access report lonely'));
$r = ask('access any');
ok('a report open to everyone names nobody, and the step says so', isset($r['steps'][0]['note']) && strpos($r['steps'][0]['note'], '1 of the 5 reports is open to everyone') === 0, $r['steps']);
$r = ask('access report budget');
ok('...in words for one', isset($r['steps'][0]['note']) && strpos($r['steps'][0]['note'], 'This report is open to everyone') === 0 && $r['steps'][0]['n'] === 0, $r['steps']);
same('scheduled mail: typed and subscribed, less the opted out, tests and paused ones', 'bob gone2 jdoe owner1 stud', who('sched any'));
same('...of one report', 'bob jdoe stud', who('sched report budget'));
same('...one filed under its number', 'owner1', who('sched report ORI_awards'));
same('grantees: a grant that reads as nothing is none', 'bob cat jdoe', who('grant any'));
same('grantees for a report: a pattern that covers it, or a tag on it', 'bob jdoe', who('grant report ORI_awards'));
same('...for a report no grant covers', '', who('grant report lonely'));
same('grantees for a tag', 'bob', who('grant tag finance'));
same('grantees for a connection', 'cat', who('grant conn fin'));
same('grantees for a table: the whole connection covers it', 'cat', who('grant table fin:LEDGER'));
same('...or the table by name', 'cat', who('grant table ieprd:PEOPLE'));
same('...and not one beside it', '', who('grant table ieprd:AWARDS'));
same('...nor one the connection does not have, by either name', array('', ''), array(who('grant table fin:NOSUCH'), who('grant table NOSUCH')));
same('administrators', 'adm owner2', who('admin'));
same('the directory by college', 'bob jdoe', who('dir ouc 14'));
same('...by unit and by department', 'bob jdoe', who('dir ouc 1401,140201'));
same('...by people tag: a shared mailbox takes mail too, someone gone does not', 'jdoe ori-list', who('dir tag preaward'));
same('...who may be a PI', 'bob jdoe', who('dir pi'));
same('...by class', 'bob jdoe', who('dir class efx'));
same('...by job title: every word, anywhere', 'jdoe', who('dir title PROF~assoc'));
same('...a % in it is a %, not anything', array('cat', 'cat'), array(who('dir title 100%'), who('dir title %')));
same('...and an _ an _, not any letter', array('cat', ''), array(who('dir title grant_'), who('dir title a_a')));
same('everyone active: people, not mailboxes', 'adm bob cat jdoe nou owner1 twin1', who('dir all'));
same('someone gone is not added by their OUC', 'cat', who('dir ouc 17'));
same('a list of people', 'ext@duke.edu jdoe nobody_here', who('people jane_doe@ncsu.edu,ext@duke.edu,nobody_here'));
same('...an OUC in it is the people in it', 'cat', who('people 17'));
$miss = function ($s) { $r = ask($s); return isset($r['steps'][0]['miss']) ? $r['steps'][0]['miss'] : null; };
same('values that name nothing are named', array('nope', 'ORI_x*'), $miss('visited report budget,nope,ORI_x*'));
same('...a tag on no report', array('NOPE'), $miss('visited tag finance,nope'));
same('...a table in no report', array('NOPE'), $miss('visited table nope'));
same('...a grant for nothing', array('NOPE'), $miss('grant tag nope'));
same('...or for a table that is not there', array('fin:NOSUCH'), $miss('grant table fin:LEDGER,fin:NOSUCH'));
same('...a listed value that can be nobody\'s name', array('!!', '12345'), $miss('people jdoe,!!,12345,nobody_here'));
same('...an OUC, a people tag, a class, a job title that nobody has, in a list too', array(array('98', '1409'), array('RENAMED'), array('ZZZ'), array('wizard', 'professor analyst'), array('98')),
    array($miss('dir ouc 14,98,1409,1402'), $miss('dir tag preaward,renamed'), $miss('dir class efx,zzz'), $miss('dir title PROF~assoc,wizard,professor~analyst,100%'), $miss('people jdoe,98')));
same('...and nothing when all of them are there', null, $miss('visited report budget,ORI_*'));
$r = ask('people jdoe,nobody_here,ext@duke.edu');
same('people the directory does not have are named', array('nobody_here'), $r['steps'][0]['strange']);
same('...and those it has, by name', array('jdoe' => array('Jane Doe', 'jane_doe@ncsu.edu'), 'ext@duke.edu' => array('Ed Extern', 'ext@duke.edu')), isset($r['steps'][0]['names']) ? $r['steps'][0]['names'] : null);
$r = ask('dir ouc 14', 'drop people bob');
same('...also those the step takes off the list', array('bob' => array('Bob Roe', 'bob@ncsu.edu')), isset($r['steps'][1]['names']) ? $r['steps'][1]['names'] : null);
$W_SQL = array();
aud()->run(penumbraAudienceClean(array(array('who' => 'owner', 'of' => 'report', 'vals' => array("x' OR '1'='1")), array('who' => 'dir', 'of' => 'title', 'vals' => array("x' OR '1'='1")),
    array('who' => 'dir', 'of' => 'tag', 'vals' => array("x' OR '1'='1")), array('who' => 'people', 'vals' => array("x' OR '1'='1@a.org")))));
ok('what is typed never becomes SQL', count($W_SQL) > 2 && !preg_grep("/'1'='1/", $W_SQL), $W_SQL);

/* ------------------------------------------------------------------------------------------------------------------ */
section('C. Steps together');
same('add, then add', 'bob cat jdoe', who('dir ouc 14', 'add dir ouc 17'));
same('keep only', 'jdoe', who('visited any all', 'keep people jdoe,twin1'));
same('leave out', 'bob', who('dir ouc 14', 'drop people jdoe'));
same('the order counts: added after it was left out', 'bob jdoe', who('dir ouc 14', 'drop people jdoe', 'add people jdoe'));
same('left out by the address, added by the Unity ID', 'bob', who('dir ouc 14', 'drop people jane_doe@ncsu.edu'));
same('kept by the address', 'jdoe', who('visited report budget', 'keep people jane_doe@ncsu.edu'));
// gone1 and gone2 are inactive in the directory, and opened reports: they are on the list, so a step about their OUC is about them
same('keep only an OUC: also those the directory calls inactive', 'cat gone1 gone2', who('visited any all', 'keep dir ouc 17'));
same('leave out an OUC: them too', 'bob jdoe late owner1 stud', who('visited any all', 'drop dir ouc 17'));
same('...and by a listed OUC, a people tag, a job title', array('bob jdoe late owner1 stud', 'gone1 jdoe', 'bob cat jdoe late stud'),
    array(who('visited any all', 'drop people 17'), who('visited any all', 'keep dir tag preaward'), who('visited any all', 'drop dir title analyst', 'add people cat')));
same('keep only everyone active: not them', 'bob cat jdoe owner1', who('visited any all', 'keep dir all'));
same('an old record of somebody who is active counts for nothing', array('', 'bob jdoe'), array(who('visited report budget', 'keep dir ouc 99'), who('visited report budget', 'drop dir ouc 99')));
same('one of them who was left out is not added back by their OUC', 'cat', who('visited report ORI_props 90d', 'drop people gone2', 'add dir ouc 17'));
$W->exec("INSERT INTO PENUMBRA_PEOPLE VALUES ('E30', NULL, 'nou2@ncsu.edu', 'Noor', 'Outis', '170101', 'Physics', 0, 'Analyst', 'person', 0, 'SPA', 'SHRA', 1)");
same('one of them who has no Unity ID either', array('cat', 'nou2'), array(who('people cat,nou2@ncsu.edu', 'drop dir ouc 06,14', 'keep dir ouc 17', 'drop people nou2'), who('people cat,nou2', 'drop people cat', 'keep dir ouc 17')));
$W->exec("DELETE FROM PENUMBRA_PEOPLE WHERE EMPLID = 'E30'");
$r = ask('visited tag FINANCE all', 'add dir ouc 14', 'keep dir ouc 14', 'drop people bob');
same('each step: how many it found, how many are on the list after it', array(array(4, 4), array(2, 4), array(2, 2), array(1, 1)), array_map(function ($s) { return array($s['n'], $s['left']); }, $r['steps']));
same('each person: the steps that put them on', array(0, 1, 2), $r['people']['jdoe']['by']);
ok('a finished list is ready', $r['ready'] === true);
$r = ask('people twin1,twin2');
same('two people, one mailbox: one message', array('twin1' => 'shared@ncsu.edu'), array_map(function ($p) { return $p['mail']; }, $r['people']));
$W->exec("UPDATE PENUMBRA_PEOPLE SET ACTIVE = 0 WHERE UNITY_ID = 'twin1'");
$r = ask('people twin1,twin2', 'add people twin1');
$p = function ($k, $f) use (&$r) { return isset($r['people'][$k]) ? $r['people'][$k][$f] : "no $k"; };   // (2026-12-28, faultfix4) somebody else on the list is a red check, not the end of the test
same('...under the one who is still here: somebody active is never unticked for a record that is not', array('twin2', '', array(0, 1)), array(implode(' ', array_keys($r['people'])), $p('twin2', 'out'), $p('twin2', 'by')));
$W->exec("UPDATE PENUMBRA_PEOPLE SET ACTIVE = 0 WHERE UNITY_ID = 'twin2'");
$W->exec("INSERT INTO PENUMBRA_AUDIT VALUES ('twin2', 'OPEN', " . w_ago(5) . ", 1, NULL)");
$r = ask('people twin1,twin2');
same('...and if neither is, what either did counts', array('twin1', '', '2026-06-10'), array(implode(' ', array_keys($r['people'])), $p('twin1', 'out'), $p('twin1', 'last')));
$W->exec("DELETE FROM PENUMBRA_AUDIT WHERE USER_ID = 'twin2'");
$W->exec("UPDATE PENUMBRA_PEOPLE SET ACTIVE = 1 WHERE UNITY_ID IN ('twin1', 'twin2')");
$r = ask('dir ouc 14', 'add people zz9');
same('by last name; those the directory does not have go last', array('jdoe', 'bob', 'zz9'), array_map('strval', array_keys($r['people'])));
same('a person HR lists twice is read from the active record', array('Bob Roe', '140201'), array($r['people']['bob']['name'], $r['people']['bob']['ouc']));
same('the day they last opened anything', '2026-06-12', $r['people']['jdoe']['last']);

/* ------------------------------------------------------------------------------------------------------------------ */
section('D. Nobody by accident');
$r = ask('visited any all');
same('left, and not seen lately: not ticked; left but seen lately: here', array('gone', ''), array($r['people']['gone1']['out'], $r['people']['gone2']['out']));
$W->exec("INSERT INTO PENUMBRA_AUDIT VALUES ('odd name', 'OPEN', " . w_ago(1) . ", 1, NULL)");
$r = ask('visited report budget');
same('a name no address can be made of', array('', 'nomail'), isset($r['people']['odd name']) ? array($r['people']['odd name']['mail'], $r['people']['odd name']['out']) : null);
$W->exec("DELETE FROM PENUMBRA_AUDIT WHERE USER_ID = 'odd name'");
same('the app\'s own accounts and an admin\'s test sign-ins are nobody', '', who('people scheduler,dev_api,system,zzp1adm,zzp2former,noone,public,adminonly,people_sync,db_backup'));
$W->exec("INSERT INTO PENUMBRA_PEOPLE VALUES ('E31', 'zzp1ang', 'zzp1ang@ncsu.edu', 'Zed', 'Pang', '170101', 'Physics', 1, 'Analyst', 'person', 0, 'SPA', 'SHRA', 1)");
same('...unless the directory knows them', 'zzp1ang', who('people zzp1ang,zzp1adm'));
$W->exec("DELETE FROM PENUMBRA_PEOPLE WHERE EMPLID = 'E31'");
same('an address left out is left out whoever has it', array('adm', 'adm twin1'), array(who('dir ouc 5101', 'drop people shared@ncsu.edu'), who('dir ouc 5101', 'drop people bob')));
$r = ask('dir tag PREAWARD', 'add people nou@ncsu.edu,zz9,x@y.org', 'add visited any all');
same('a Unity ID is one the directory has, or one somebody signed in with, or one it does not know', array('jdoe', '', '', 'zz9', '', 'stud'), array_map(function ($k) use ($r) { return $r['people'][$k]['uid']; }, array('jdoe', 'ori-list', 'nou', 'zz9', 'x@y.org', 'stud')));
$many = implode(',', array_map(function ($i) { return "zzq$i"; }, range(1, 60)));
$r = ask("visited report $many", "add people $many");
same('what came to nothing is named whole: the page shows the first of it and says how many more', array(60, 60), array(count($r['steps'][0]['miss']), count($r['steps'][1]['strange'])));
$r = ask('dir ouc 14', 'keep visited report', 'drop people jdoe');
same('a step that still waits: the list is not ready, and nothing is dropped by it', array(false, 'vals', 1), array($r['ready'], isset($r['steps'][1]['wait']) ? $r['steps'][1]['wait'] : null, count($r['people'])));
$r = aud()->run(penumbraAudienceClean(array(st('dir ouc 14'), array('do' => 'keep', 'who' => 'zap'))));
ok('a step that cannot be read: not ready', $r['ready'] === false && isset($r['steps'][1]['bad']), $r['steps']);
ok('no steps, no list', aud()->run(array())['ready'] === false);
$W_FAIL = 'SELECT DISTINCT LOWER(TRIM(a.USER_ID))';
$r = ask('dir ouc 14', 'keep visited report budget');
ok('a step the database did not answer: not ready, and it says so', $r['ready'] === false && isset($r['steps'][1]['err']), $r['steps']);
$W_FAIL = 'MAX(TIMESTAMP)';
$e = ''; try { ask('dir ouc 14'); } catch (Throwable $x) { $e = $x->getMessage(); }
ok('who is still here cannot be read: no list, not one that calls them gone', $e !== '');
same('...and the second look does without', 'jane_doe@ncsu.edu', aud()->named(array('jdoe'))['jdoe']['mail']);
$W_FAIL = '';
$n = aud()->named(array('jdoe', 'jane_doe', 'bob', '14', 'scheduler', 'nobody_here', 'x@y.org'));
$k = array_map('strval', array_keys($n)); sort($k, SORT_STRING);
same('the second look: names only. An OUC is nobody\'s, and two names of one person are one', array('14', 'bob', 'jdoe', 'nobody_here', 'x@y.org'), $k);
same('...with the address the directory has now', 'jane_doe@ncsu.edu', $n['jdoe']['mail']);
$W_FAIL = 'PENUMBRA_PEOPLE';
$e = ''; try { aud()->named(array('jdoe')); } catch (Throwable $x) { $e = $x->getMessage(); }
ok('...and with no directory there is no second look', $e !== '');
$W_FAIL = '';

/* ------------------------------------------------------------------------------------------------------------------ */
section('E. What the pickers offer');
$l = aud()->lists(array('14' => 'Engineering'), 'strtoupper');
same('reports by title, the tools and the home page left out', array('ORI_awards', 'budget', 'lonely', 'ORI_props', 'BUDGET'), array_column($l['reports'], 0));
same('titles without their markup', 'Budget by college', $l['reports'][1][1]);
same('tags, and on how many reports', array(array('AWARDS', '', 2), array('FINANCE', '', 2)), $l['tags']);
same('connections', array(array('fin', 'FIN', 2), array('ieprd', 'IEPRD', 2)), $l['conns']);
same('tables; a word the scan misread is none', array('ieprd:AWARDS', 'fin:LEDGER', 'ieprd:PEOPLE'), array_column($l['tables'], 0));
same('a college by its name, with its people', array('14', 'Engineering', 2), $l['oucs'][1]);
same('a department', array('140101', 'Electrical Engineering', 1), $l['oucs'][5]);
same('people tags, the active people counted', array(array('POSTAWARD', '', 1), array('PREAWARD', '', 2)), $l['ptags']);
same('classes', array('SPA', 'EFX'), array_column($l['classes'], 0));
$W_FAIL = 'PENUMBRA_PEOPLE ';
$l = aud()->lists();
ok('one that cannot be read costs only itself', $l['oucs'] === null && $l['classes'] === null && count($l['reports']) === 5 && count($l['tags']) === 2, array_map('gettype', $l));
$W_FAIL = '';
$l = aud(array('refs' => null))->lists();
ok('...the table map too: the connections are still there', $l['tables'] === null && count($l['conns']) === 2, $l['conns']);

/* ------------------------------------------------------------------------------------------------------------------ */
section('F. The message');
$why = null;
$m = penumbraNoticeMailClean(array(), $why);
same('what is asked for', array('Write a subject.', 'Write the message.'), $why);
$m = penumbraNoticeMailClean(array('subject' => " A\r\nBcc: x@y.org\t b ", 'text' => "one \r\n\r\ntwo\x07", 'look' => 'zap', 'from' => 'zap', 'link' => ''), $why);
same('a subject is one line', 'A Bcc: x@y.org b', $m['subject']);
same('the text keeps its lines and loses what is not text', "one\n\ntwo", $m['text']);
same('a level and a sender it knows', array('info', 'penumbra', array()), array($m['look'], $m['from'], $why));
$link = function ($l, $t = '') use (&$why) { $m = penumbraNoticeMailClean(array('subject' => 's', 'text' => 't', 'link' => $l, 'label' => $t), $why); return array($m['url'], $m['label'], count($why)); };
same('a button to a report', array(PENUMBRA_NOTICE_MAIL_LINK . 'budget', 'Open the report', 0), $link('budget'));
same('a button to an address, with its own text', array('https://x.org/a?b=1', 'Go', 0), $link('https://x.org/a?b=1', ' Go '));
foreach (array('javascript:alert(1)', 'data:text/html,x', '//x.org', 'a b', 'https://x.org/"onclick="') as $l) same("a button to nowhere good: $l", array('', 1), array($link($l)[0], $link($l)[2]));
penumbraNoticeMailClean(array('subject' => 's', 'text' => str_repeat('x', 8001)), $why);
same('too long is said, not cut in silence', 1, count($why));
same('a subject that is not text is none', '', penumbraNoticeMailClean(array('subject' => "\xff\xfe", 'text' => 't'), $why)['subject']);
$H = 'penumbraNoticeMailHtml';
same('paragraphs and lines', '<p style="margin:0 0 12px;">a<br>b</p><p style="margin:0 0 12px;">c</p>', $H("a\nb\n\nc"));
same('a list between paragraphs', array(1, 2, 2), array(substr_count($H("x\n- a\n* b\ny"), '<ul '), substr_count($H("x\n- a\n* b\ny"), '<li '), substr_count($H("x\n- a\n* b\ny"), '<p ')));
same('bold', '<p style="margin:0 0 12px;"><strong>a b</strong> 2 ** 3 ** 4</p>', $H('**a b** 2 ** 3 ** 4'));
ok('markup is text', strpos($H('<img src=x onerror=alert(1)> & "q"'), '<img') === false && strpos($H('a & b'), 'a &amp; b') !== false);
$href = function ($t) use ($H) { preg_match_all('/<a href="([^"]*)"/', $H($t), $m); return array_map('html_entity_decode', $m[1]); };
same('addresses lose the sentence around them', array('https://x.org/a', 'https://x.org/b_(c)', 'https://x.org/d', 'https://x.org/e__f'), $href('https://x.org/a. https://x.org/b_(c) (https://x.org/d), **https://x.org/e__f**'));
same('...as a word processor writes it too', array('https://x.org/a', 'https://x.org/b', 'https://x.org/c', 'https://x.org/d?e=[1]', 'https://x.org/f_(g)'), $href("\u{201c}https://x.org/a\u{201d}, https://x.org/b\u{2026} https://x.org/c\u{a0}and [https://x.org/d?e=[1]]. (https://x.org/f_(g))."));
same('an address with & and a quote after it', array('https://x.org/?a=1&b=2'), $href('https://x.org/?a=1&b=2"x'));
same('only web addresses are links', array(), $href('javascript:alert(1) ftp://x mailto:a@b.c'));

/* ------------------------------------------------------------------------------------------------------------------ */
section('G. The card and the envelope');
$msg = penumbraNoticeMailClean(array('subject' => 'Down "Friday"', 'text' => "Hi.\n.dot line\n\nSee https://x.org", 'look' => 'warn', 'link' => 'budget'), $why);
$by = array('uid' => 'adm', 'name' => 'Ada Min', 'mail' => 'adm@ncsu.edu');
$card = penumbraNoticeMailCard($msg, $by);
ok('the card is the app\'s own shell', strpos($card, substr(penumbra_email_open('x', '#1'), 0, 200)) === 0);
same('...as wide as a phone allows: the shell\'s fixed width was there to replace', array(0, 1), array(substr_count($card, 'style="width:640px'), substr_count($card, 'style="width:100%; max-width:640px;')));
ok('the subject is its heading, escaped', strpos($card, 'Down &quot;Friday&quot;') !== false);
ok('the button goes where it says', strpos($card, 'href="' . PENUMBRA_NOTICE_MAIL_LINK . 'budget"') !== false && strpos($card, 'Open the report') !== false);
ok('the foot says who sent it and where an answer goes', strpos($card, 'Sent by Ada Min (adm@ncsu.edu) from Penumbra. A reply to this message goes to them.') !== false);
$even = function ($t) use ($card) { return preg_match_all("/<$t\\b/", $card) === substr_count($card, "</$t>"); };
ok('the tags are closed', $even('table') && $even('tr') && $even('td') && $even('div') && substr(rtrim($card), -14) === '</body></html>', substr($card, -60));
$lum = function ($h) { $o = array(); foreach (array(1, 3, 5) as $i) { $x = hexdec(substr($h, $i, 2)) / 255; $o[] = $x <= .03928 ? $x / 12.92 : pow(($x + .055) / 1.055, 2.4); } return .2126 * $o[0] + .7152 * $o[1] + .0722 * $o[2]; };
foreach (penumbraNoticeMailLooks() as $k => $x) ok("white reads on the $k band", 1.05 / ($lum($x['band']) + .05) >= 4.5, $x);
eval(pnb_lift("$APP/share.php", 'share_from_header'));
foreach (array('Ada Min', "O'Brien, Pat", "Ren\u{e9}e Dupont", "A \"B\" <c@d.e>\r\nBcc: x", str_repeat("\u{17e}ivko ", 20), '', "\u{1f600}\u{1f600}") as $n) {
    same('the From line is the shared email\'s: ' . substr(json_encode($n), 0, 30), share_from_header($n, 'Penumbra <no-reply@ncsu.edu>'), penumbraNoticeMailFrom(array('from' => 'me'), array('name' => $n)));
}
same('from Penumbra, the sender\'s name stays out of it', 'Penumbra <no-reply@ncsu.edu>', penumbraNoticeMailFrom(array('from' => 'penumbra'), $by));
$_SERVER['HTTP_SHIB_GIVENNAME'] = ' Ada'; $_SERVER['HTTP_SHIB_SN'] = "Min\r\n"; $_SERVER['HTTP_SHIB_MAIL'] = "a@b.c\r\nBcc: x@y.org";
same('who sends comes from the sign-in; an address that is none falls back to the Unity ID\'s', array('uid' => 'adm', 'name' => 'Ada Min', 'mail' => 'adm@ncsu.edu'), penumbraNoticeMailSender('ADM'));
same('[Penumbra] goes in front once', array('[Penumbra] Down', 'Penumbra is down'), array(penumbraNoticeMailSubject(array('subject' => 'Down')), penumbraNoticeMailSubject(array('subject' => 'Penumbra is down'))));
$b = penumbraNoticeMailBuild($msg, $by);
$hd = $b['headers'];
ok('headers: from, reply, one line each', preg_match('/^From: Penumbra <no-reply@ncsu\.edu>\r\nReply-To: adm@ncsu\.edu\r\n/', $hd) && !preg_match('/[^\r]\n|\r[^\n]/', $hd) && substr($hd, -2) === "\r\n", $hd);
ok('no out-of-office answers to whoever sent it', strpos($hd, 'Auto-Submitted: auto-generated') !== false && strpos($hd, 'X-Auto-Response-Suppress: All') !== false);
preg_match('/boundary="([^"]+)"/', $hd, $x);
$parts = explode('--' . $x[1], $b['body']);
same('a text part, a card part, and the end', array(4, '', "--\r\n"), array(count($parts), $parts[0], $parts[3]));
$part = function ($i) use ($parts) { $p = explode("\r\n\r\n", $parts[$i], 2); return array($p[0], quoted_printable_decode(substr($p[1], 0, -2))); };
same('the text part is the message, its button and its foot', "[Penumbra] Down \"Friday\"\r\n\r\nHi.\r\n.dot line\r\n\r\nSee https://x.org\r\n\r\nOpen the report: " . PENUMBRA_NOTICE_MAIL_LINK . "budget\r\n\r\n--\r\n" . penumbraNoticeMailFoot($by) . "\r\n", $part(1)[1]);
same('the card part is the card the preview shows', $card, $part(2)[1]);
$lines = explode("\r\n", $b['body']);
ok('lines mail can carry: short, whole, none starting with a dot', !preg_grep('/^\./', $lines) && !preg_match('/[^\r]\n|\r[^\n]/', $b['body']) && max(array_map('strlen', $lines)) <= 76, array(preg_grep('/^\./', $lines), max(array_map('strlen', $lines))));
same('a test says so', 'Test: [Penumbra] Down "Friday"', penumbraNoticeMailBuild($msg, $by, true)['subject']);
$long = trim(str_repeat("caf\u{e9} \u{1f600} ", 12));
$u = penumbraNoticeMailBuild(array('subject' => $long) + $msg, $by)['subject'];
ok('a subject outside ASCII: whole, encoded, folded', preg_replace_callback('/=\?UTF-8\?B\?([^?]+)\?=/', function ($m) { return base64_decode($m[1]); }, str_replace("\r\n ", '', $u)) === '[Penumbra] ' . $long && max(array_map('strlen', explode("\r\n ", $u))) <= 75, $u);
ok('no reply address, no Reply-To', strpos(penumbraNoticeMailBuild($msg, array('mail' => '') + $by)['headers'], 'Reply-To') === false);

/* ------------------------------------------------------------------------------------------------------------------ */
section('H. The sending');
$GOT = array(); $SAY = array(); $IDS = array();   // who was mailed; address => what the relay says instead; each message's id
$mailer = function ($to, $s, $body, $h) {
    global $GOT, $SAY, $IDS;
    $GOT[] = $to;
    $IDS[] = preg_match('/Message-ID: <[a-f0-9]{32}@ncsu\.edu>\r\n$/', $h, $m) ? $m[0] : '';
    if (!isset($SAY[$to])) return true;
    if ($SAY[$to] === 'DIE') throw new Exception('the request died');
    @trigger_error('mail(): ' . $SAY[$to], E_USER_WARNING);
    return false;
};
$id = function ($c) { return str_repeat($c, 32); };
$to = function ($n) { return array_map(function ($i) { return array("u$i", "u$i@ncsu.edu"); }, range(0, $n - 1)); };
$new = function ($c, $n) use ($id, $msg, $to, $by) { return penumbraNoticeMailStart($id($c), $msg, array(), $to($n), $by); };
$go = function ($c, $o = array()) use ($mailer, $id) { return penumbraNoticeMailStep(penumbraNoticeMailJob($id($c)), $o + array('mailer' => $mailer, 'secs' => 60)); };
same('put on file: nothing goes out', array('', 0), array($new('a', 5), count($GOT)));
same('the same press twice is one send', 'again', $new('a', 9));
same('...the first one', 5, count(penumbraNoticeMailJob($id('a'))['to']));
ok('an id of another shape is no file', penumbraNoticeMailFile('../x', 'json') === '' && penumbraNoticeMailJob('../x') === null && penumbraNoticeMailStart('../x', $msg, array(), $to(1), $by) !== '');
$s = $go('a', array('max' => 2));
same('a few at a time', array(2, 3, false, array('u0@ncsu.edu', 'u1@ncsu.edu')), array($s['sent'], $s['left'], $s['done'], $GOT));
$s = $go('a', array('secs' => 0));
same('...or as long as it may take', 3, $s['left']);
$s = $go('a');
ok('then the rest, and it says once that it is finished', $s['left'] === 0 && $s['done'] && !empty($s['ended']), $s);
$s = $go('a');
same('asked again, it sends nothing', array(5, true), array(count($GOT), empty($s['ended'])));
same('each message has its own id', array(5, false), array(count(array_unique($IDS)), in_array('', $IDS, true)));
$GOT = array(); $SAY = array('u1@ncsu.edu' => "550 no\r\n such user");
$new('b', 3);
$s = $go('b');
same('one refused address costs that person only', array(2, array(1 => '550 no such user'), 0, '', true), array($s['sent'], $s['no'], $s['left'], $s['down'], $s['done']));
$GOT = array(); $SAY = array(); foreach (range(2, 9) as $i) $SAY["u$i@ncsu.edu"] = '451 busy';
$new('c', 12);
$s = $go('c');
same('five in a row is the relay: it stops there, says why, and those five go again', array(2, 0, 10, '451 busy', false, 7), array($s['sent'], count($s['no']), $s['left'], $s['down'], $s['done'], count($GOT)));
$SAY = array(); $GOT = array();
$s = $go('c');
same('...when it is back, the rest, nobody twice', array(12, 0, '', true, 10), array($s['sent'], $s['left'], $s['down'], $s['done'], count($GOT)));
same('a refusal with no reason still reads', 'the mail server did not take it', penumbraNoticeMailOne('z@ncsu.edu', $b, function () { return false; }));
$GOT = array(); $SAY = array('u2@ncsu.edu' => 'DIE');
$new('e', 4);
$died = false; try { $go('e'); } catch (Throwable $x) { $died = true; }
$SAY = array();
$s = $go('e');
same('a request that died on one person: counted as lost, never mailed twice', array(true, 3, array(2 => 'no answer'), 0, true, 4), array($died, $s['sent'], $s['lost'], $s['left'], $s['done'], count($GOT)));
// what the relay says is read: nobody there, not now, a bad address, the line broke
$CON = 'Failed to connect to mailserver at "relay" port 25, verify your "SMTP" and "smtp_port" setting in php.ini or use ini_set()';
same('what went wrong, read', array('them', 'them', 'them', 'no', 'no', 'no', 'later', 'later', 'later', 'lost', 'no'), array_map('penumbraNoticeMailWhy', array('SMTP server response: 550 5.1.1 <x@y>: User unknown', 'SMTP server response: 550 #5.1.0 Address rejected',
    'SMTP server response: 552-5.2.2 full', 'SMTP server response: 550 5.7.1 denied', 'SMTP server response: 553 5.1.8 Sender address', 'SMTP server response: 550 no', 'SMTP server response: 451 4.7.1 later', $CON, 'Failed to Send', 'Failed to Receive', 'Bad Message Subject')));
$all = function ($n, $say) { $o = array(); for ($i = 0; $i < $n; $i++) $o["u$i@ncsu.edu"] = $say; return $o; };
$GOT = array(); $SAY = $all(12, $CON);
$new('7', 12);
$s = $go('7', array('max' => 1));
same('a relay that is not there takes one request for each person', array(1, '', 11), array(count($s['no']), $s['down'], $s['left']));
$s = $go('7', array('max' => 1));
same('...the second one in a row pauses it, across requests: everybody still has it coming', array(0, 12, 'Failed to connect to mailserver at "relay" port 25', false, 2), array(count($s['no']), $s['left'], $s['down'], $s['done'], count($GOT)));
$SAY = array(); $GOT = array();
$s = $go('7');
same('...and back again: all 12, those nobody tried first', array(12, true, 'u2@ncsu.edu', 'u1@ncsu.edu'), array($s['sent'], $s['done'], $GOT[0], end($GOT)));
$GOT = array(); $SAY = $all(6, 'SMTP server response: 550 5.1.1 User unknown');
$new('8', 8);
$s = $go('8');
same('six bad addresses in a row, says a relay that is there: they cost only themselves', array(2, 6, '', true), array($s['sent'], count($s['no']), $s['down'], $s['done']));
$GOT = array(); $SAY = array('u1@ncsu.edu' => 'SMTP server response: 451 4.7.1 try later');
$new('9', 3);
$s = $go('9');
same('"not now" for one: the others go, and that one waits', array(2, 1, 'SMTP server response: 451 4.7.1 try later', false), array($s['sent'], $s['left'], $s['down'], $s['done']));
$SAY = array();
$s = $go('9');
same('...and gets it later', array(3, 0, true, 4), array($s['sent'], $s['left'], $s['done'], count($GOT)));
$GOT = array(); $SAY = $all(5, 'SMTP server response: 550 no');
$new('0', 8);
$s = $go('0'); $a = array($s['sent'], $s['left'], $s['down']);
$s = $go('0'); $b2 = array($s['sent'], $s['left'], $s['down']);
$s = $go('0');
same('five refused for good: it comes to an end, the others served first, the third refusal stands', array(array(0, 8, 'SMTP server response: 550 no'), array(3, 5, 'SMTP server response: 550 no'), array(3, 0, 5, true), 18), array($a, $b2, array($s['sent'], $s['left'], count($s['no']), $s['done']), count($GOT)));
$GOT = array(); $SAY = array('u0@ncsu.edu' => 'Failed to Receive');
$new('d', 2);
$s = $go('d');
same('the line broke: they may have it, so it never goes again', array(1, array(0 => 'Failed to Receive'), 0, true, 2), array($s['sent'], $s['lost'], count($s['no']), $s['done'], count($GOT)));
$j = penumbraNoticeMailJob($id('d')); $say = penumbraNoticeMailSay($j, $s);
same('...and who that is, is said', array(1, array(array('u0@ncsu.edu', 'Failed to Receive')), 0), array($say['lost'], $say['unsure'], $say['refused']));
$GOT = array(); $SAY = $all(9, 'DIE');
$new('3', 9);
for ($i = 0; $i < 2; $i++) { try { $go('3'); } catch (Throwable $x) { } }
try { $s = $go('3'); } catch (Throwable $x) { $s = array('down' => $x->getMessage()) + penumbraNoticeMailState(penumbraNoticeMailJob($id('3'))); }   // (2026-12-28, faultfix4) one that tries a third is a red check, not the end of the test
same('two requests in a row that died: it pauses, before it has tried everybody that way', array(2, 2, 7, 'no answer'), array(count($GOT), count($s['lost']), $s['left'], $s['down']));
// its record: never taken for an empty one
$SAY = array(); $GOT = array();
$new('4', 12);
$go('4', array('max' => 11));
$LOG = penumbraNoticeMailFile($id('4'), 'log');
file_put_contents($LOG, '> 1', FILE_APPEND);   // "> 11" on a full disk
$s = penumbraNoticeMailState(penumbraNoticeMailJob($id('4')));
same('a line that was cut short is not read', array(11, 1, 0), array($s['sent'], $s['left'], count($s['lost'])));
$s = $go('4');
same('...and not added to: the last one goes, nobody twice', array(12, true, 12, 12), array($s['sent'], $s['done'], count($GOT), count(array_unique($GOT))));
$GOT = array();
$new('5', 4);
$go('5', array('max' => 2));
$h = fopen(penumbraNoticeMailFile($id('5'), 'log'), 'r+'); flock($h, LOCK_EX);
$e = ''; try { $go('5'); } catch (PenumbraNoticeMailTrouble $x) { $e = $x->getMessage(); }
same('a record that cannot be read sends nothing, and says so', array('The record of who got this could not be read just now.', 2), array($e, count($GOT)));
flock($h, LOCK_UN); fclose($h);
same('...nor does one that cannot be written', array('Who got this could not be written down just now, so nobody else was sent it.', 2), array((function () use ($id, $go) {
    $f = penumbraNoticeMailFile($id('5'), 'log');
    chmod($f, 0444);
    try { $go('5'); return ''; } catch (PenumbraNoticeMailTrouble $x) { return $x->getMessage(); } finally { chmod($f, 0666); }
})(), count($GOT)));
$s = $go('5');
same('...and then the rest', array(4, true, 4), array($s['sent'], $s['done'], count($GOT)));
$GOT = array();
$new('6', 3);
$look = null;
$f = penumbraNoticeMailJob($id('6'));
penumbraNoticeMailStep($f, array('secs' => 60, 'max' => 2, 'mailer' => function ($t) use ($mailer, $f, &$look) { if ($t === 'u1@ncsu.edu') $look = penumbraNoticeMailLook($f); return $mailer($t, '', '', ''); }));
same('looked at while it sends: the one on its way is not lost', array(true, 1, 0), array(!empty($look['busy']), $look['sent'], count($look['lost'])));
file_put_contents(penumbraNoticeMailFile($id('6'), 'log'), "> 2\n", FILE_APPEND);
$look = penumbraNoticeMailLook($f);
same('...and with nobody on it, it is', array(true, 1), array(empty($look['busy']), count($look['lost'])));
$GOT = array();
$new('f', 4);
$f = penumbraNoticeMailJob($id('f'));
$s = penumbraNoticeMailStep($f, array('secs' => 60, 'mailer' => function ($t) use ($mailer, $f) { if ($t === 'u1@ncsu.edu') penumbraNoticeMailStop($f); return $mailer($t, '', '', ''); }));
same('Stop, pressed while it sends: after the message on its way', array(2, 2, true, false), array($s['sent'], $s['left'], $s['stopped'], $s['done']));
$s = $go('f');
same('...stopped stays stopped', array(2, 2), array($s['sent'], count($GOT)));
penumbraNoticeMailStop($f, true);
$s = $go('f');
same('...until it may go on', array(4, 4, true), array($s['sent'], count($GOT), $s['done']));
$GOT = array();
$new('1', 3);
$lock = fopen(penumbraNoticeMailFile($id('1'), 'lock'), 'c'); flock($lock, LOCK_EX);
$s = $go('1');
same('a second request while one is on it sends nothing, and says so', array(true, 3, 0), array(!empty($s['busy']), $s['left'], count($GOT)));
flock($lock, LOCK_UN); flock($lock, LOCK_SH);
ok('...however the first one holds it: never two at once', !empty($go('1')['busy']) && !$GOT);
flock($lock, LOCK_UN); fclose($lock);
$j = penumbraNoticeMailJob($id('b'));
$say = penumbraNoticeMailSay($j, penumbraNoticeMailState($j), true);
same('a send as the page shows it', array(3, 2, array(array('u1@ncsu.edu', '550 no such user')), 1, true, 'budget'), array($say['n'], $say['sent'], $say['no'], $say['refused'], $say['done'], $say['msg']['link']));
ok('...without its message until it is asked for', !isset(penumbraNoticeMailSay($j, penumbraNoticeMailState($j))['msg']));
touch(penumbraNoticeMailFile($id('a'), 'json'), time() - 5000);
$ids = array_column(penumbraNoticeMailJobs(), 'id');
same('the sends, newest first', array(15, 'a'), array(count($ids), substr((string)end($ids), 0, 1)));
$many = penumbraNoticeMailJobs(99); $want = array();
foreach ($many as $n => $j) { if ($n < 3 || !penumbraNoticeMailState($j)['done']) $want[] = $j['id']; }
same('...the last few, and every older one that has not come to its end', $want, array_column(penumbraNoticeMailJobs(3), 'id'));
ok('(there are older ones of both kinds)', count($want) > 3 && count($want) < count($many), array(count($want), count($many)));
$j = penumbraNoticeMailJob($id('b')); $said = array();
$tell = function ($yes) use (&$said, $j) { return penumbraNoticeMailTold($j, function () use (&$said, $yes) { $said[] = $yes; return $yes; }); };
same('its row in the activity log: asked for until it is written, then no more', array(array(false, true, true), array(false, true)), array(array($tell(false), $tell(true), $tell(true)), $said));
foreach (array('json', 'log') as $k) touch(penumbraNoticeMailFile($id('a'), $k), time() - 91 * 86400);
touch(penumbraNoticeMailFile($id('b'), 'json'), time() - 89 * 86400);
$new('2', 1);
clearstatcache();
ok('after 90 days a send leaves the file', !is_file(penumbraNoticeMailFile($id('a'), 'json')) && !is_file(penumbraNoticeMailFile($id('a'), 'log')) && is_file(penumbraNoticeMailFile($id('b'), 'json')));

/* ------------------------------------------------------------------------------------------------------------------ */
section('I. The ways in, and the gate');
foreach (pnb_lift("$APP/penumbra_admin_chrome.php", array('penumbra_admin_h', 'penumbra_admin_notice_tabs')) as $c) eval($c);
$tabs = function ($on) { ob_start(); penumbra_admin_notice_tabs($on); return ob_get_clean(); };
$page = function ($t) { return preg_match('/aria-current="page" href="([^"]+)"/', $t, $m) ? $m[1] : ''; };
same('two pages, each marks itself', array('system_notice.php', 'notice_email.php', 2), array($page($tabs('screen')), $page($tabs('email')), substr_count($tabs('email'), '<a ')));
$src = function ($f) use ($APP) { return file_get_contents("$APP/$f"); };
$NE = $src('notice_email.php'); $SN = $src('system_notice.php'); $AN = $src('analytics_all.php');
preg_match_all('/^  (\.tabs .+)$/m', $tabs('email'), $x);
$tags = $src('tags_admin.php');
same('in the dress of the Tags page, rule for rule (the strip itself has another margin)', array(6, array()), array(count($x[1]), array_values(array_filter(array_slice($x[1], 1), function ($r) use ($tags) { return strpos($tags, $r) === false; }))));
ok('...which the tab that is on wears', strpos($tabs('screen'), '<a class="tab-btn active" aria-current="page" href="system_notice.php"') !== false && strpos($tabs('screen'), '<a class="tab-btn" href="notice_email.php"') !== false, $tabs('screen'));
$head = function ($t) { return preg_match('/penumbra_admin_open\(.*?\);/', $t, $m) ? $m[0] : $t; };
ok('...under one heading, so going from tab to tab moves nothing', $head($NE) === $head($SN) && strlen($head($NE)) < 200, array($head($NE), $head($SN)));
preg_match_all('/<input type="text"[^>]*>/', $NE, $x);
$off = array_filter($x[0], function ($t) { foreach (array('autocomplete="off"', ' data-1p-ignore', 'data-lpignore="true"', 'data-bwignore="true"', 'data-form-type="other"') as $w) if (strpos($t, $w) === false) return true; return false; });
same('no password manager takes a box for a sign-in: the four attributes of the app', array(4, array()), array(count($x[0]), array_values($off)));
ok('both pages draw them', strpos($NE, "penumbra_admin_notice_tabs('email')") !== false && strpos($SN, "penumbra_admin_notice_tabs('screen')") !== false);
$at = function ($s) use ($NE) { $p = strpos($NE, $s); return $p === false ? PHP_INT_MAX : $p; };
ok('the page: who is asking, then the token, then the request', $at('if (empty($currentUserKey) || !$isAdmin) {') < $at("\$_SESSION['pnb_notice_csrf']") && $at('session_write_close();') < $at('function pnb_ne_answer') && $at('if (!hash_equals($CSRF,') < $at('pnb_ne_do($do, is_array(') && $at('pnb_ne_do($do, is_array(') < PHP_INT_MAX);
same('a request is answered in one place, behind that gate', 2, substr_count($NE, 'pnb_ne_do('));
foreach (array('penumbra_audience.php', 'penumbra_notice_mail.php') as $f) ok("$f answers nothing by itself", (bool)preg_match('/^if \(isset\(\$_SERVER\[\'SCRIPT_FILENAME\'\]\).*?http_response_code\(403\);/ms', $src($f)));
ok('the Notice page has the button', strpos($SN, 'id="nmMail"') !== false);

// Platform Metrics: the block that makes its links, run as it stands with the page's filters set
$block = preg_match('~^// \(2026-12-11, noticemail\) "Email\.\.\.":.*?^\$anMailScope = function.*?^};\R~ms', $AN, $x) ? $x[0] : '';
ok('its block was found', strpos($block, '$anMailHref = function') !== false && substr_count($block, "require_once 'penumbra_audience.php';") === 1, substr($block, 0, 200));
$block = str_replace("require_once 'penumbra_audience.php';", '', $block);
function penumbraSystemShortIds() { return array('__HOME__', 'penumbra_tools'); }
$metrics = function (array $v) use ($block, $back) {
    extract($v + array('isAdmin' => true, 'noadm' => null, 'anCalMode' => false, 'rangeParam' => '30', 'customFrom' => '', 'customTo' => '', 'userSearch' => '', 'oucSearch' => '', 'excludeAdmins' => false, 'excludeMe' => false,
        'currentUserKey' => 'adm', 'whenLabel' => '', 'ipSearch' => '', 'anReportScope' => false, 'reportExactId' => '', 'reportSearch' => '', 'reportFilterA' => '', 'reportBinds' => array(), 'tagSearch' => '', 'run' => 'w_query'));
    eval($block);
    if (!$anMailHref) return null;
    $s = $anMailScope();
    return array('scope' => $s, 'steps' => $s ? $back(html_entity_decode($anMailHref($s[0], $s[1])))['steps'] : null, 'less' => $anMailLess);
};
$vis = function ($of, $vals, $more = array('win' => '30')) { return array('do' => 'add', 'who' => 'visited', 'of' => $of, 'vals' => $vals) + $more; };
same('no filter: visitors of any report in the window', array($vis('any', array())), $metrics(array())['steps']);
same('a tag', array($vis('tag', array('FINANCE'))), $metrics(array('tagSearch' => 'FINANCE'))['steps']);
same('a search: the reports it finds', array($vis('report', array('ORI_awards', 'ORI_props'))), $metrics(array('reportSearch' => 'ori', 'reportFilterA' => ' AND UPPER(r.SHORT_ID) LIKE :q', 'reportBinds' => array(':q' => 'ORI%')))['steps']);
same('one report\'s own page', array($vis('report', array('budget'))), $metrics(array('anReportScope' => true, 'reportExactId' => 'budget'))['steps']);
same('a page that is no report has no such list', null, $metrics(array('anReportScope' => true, 'reportExactId' => '__HOME__'))['scope']);
same('a search that finds nothing has none either', null, $metrics(array('reportSearch' => 'zz', 'reportFilterA' => ' AND 1=0'))['scope']);
$dates = array('rangeParam' => 'custom', 'customFrom' => '2026-01-01', 'customTo' => '2026-01-31');
same('two dates', array($vis('any', array(), array('win' => 'custom', 'from' => '2026-01-01', 'to' => '2026-01-31'))), $metrics($dates)['steps']);
$who = array('userSearch' => 'jdoe', 'oucSearch' => '1401', 'excludeAdmins' => true, 'excludeMe' => true);
same('the person, the OUC, the admins and "me" go along', array('keep people jdoe', 'keep dir 1401', 'drop admin ', 'drop people adm'),
    array_map(function ($s) { return $s['do'] . ' ' . $s['who'] . ' ' . implode(',', $s['vals']); }, array_slice($metrics($who)['steps'], 1)));
foreach (array($dates, array('tagSearch' => 'FINANCE', 'rangeParam' => '24h')) as $v) {
    $sent = $metrics($who + $v)['steps']; $read = penumbraAudienceClean($sent);
    array_walk($sent, 'ksort'); array_walk($read, 'ksort');
    same('what Metrics writes is what the page reads', $sent, $read);
}
same('what does not go along is said on the button', array('', ', without the weekday or hour filter', ', without the address filter', ', without the weekday, hour and address filters'),
    array($metrics(array())['less'], $metrics(array('whenLabel' => 'Mondays'))['less'], $metrics(array('ipSearch' => '1.2.3.4'))['less'], $metrics(array('whenLabel' => 'Mondays', 'ipSearch' => '1.2.3.4'))['less']));
same('...of both', 2, preg_match_all('/Email(?: its users)?<\?php echo \$anMailLess; \?>&hellip;<\/a>/', $AN));
ok('...and no number, which is counted another way there', !preg_match('/Email its <\?php/', $AN));
same('only an admin sees one', array(null, null, null), array($metrics(array('isAdmin' => false)), $metrics(array('noadm' => '1')), $metrics(array('anCalMode' => true))));
same('the Users card and each table have theirs', array(1, 1), array(substr_count($AN, '$anMailHref($anMailS[0]'), substr_count($AN, '$anMailHref($anMailT[0]')));

if ($opt['control']) ok('CONTROL: this one fails', false);
echo "SUMMARY  pass=$PASS  fail=$FAIL\n";
exit($FAIL ? 1 : 0);
