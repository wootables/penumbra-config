<?php
/**
 * Suite "verified": the pure part of penumbra_verified.php (fingerprint, status, lists, mail, DDL).
 * Run: php test_verified.php <app dir>     Exit 0 = all green, 1 = a red, 2 = could not run.
 */
date_default_timezone_set('America/New_York');
$app = isset($argv[1]) ? rtrim($argv[1], "/\\") : '';
if ($app === '' || !is_file($app . '/penumbra_verified.php')) { fwrite(STDERR, "usage: php test_verified.php <app dir>\n"); exit(2); }
require $app . '/penumbra_verified.php';
if (is_file($app . '/penumbra_email_shell.php')) require $app . '/penumbra_email_shell.php';

$pass = 0; $fail = 0;
function ok($name, $cond, $got = null) {
    global $pass, $fail;
    if ($cond) { $pass++; return; }
    $fail++;
    echo "RED  $name" . ($got !== null ? '   got: ' . json_encode($got) : '') . "\n";
}
function eq($name, $got, $want) { ok($name, $got === $want, $got); }

/* ---- fingerprint ---- */
$base = array('query' => 'SELECT 1 FROM DUAL', 'reportSnippet' => 'x', 'reportTitle' => 'T', 'theme' => 'a', 'noLimit' => false,
              'visibleColumns' => array(1, 2), 'calcColumns' => array(array('name' => 'A', 'f' => '1+1')));
$fp = penumbraVerifyFingerprint($base);
eq('F1 sha256 hex', (bool)preg_match('/^[0-9a-f]{64}$/', $fp), true);
eq('F2 json string = array', penumbraVerifyFingerprint(json_encode($base)), $fp);
foreach (penumbraVerifyLookKeys() as $k) {
    if ($k === 'columnSummaryFormulas') continue;   // (vfyrest) a formula counts: checks R1-R5
    $s = $base; $s[$k] = array('changed' => 1, 'x' => array(3));
    eq("F3 look key $k does not count", penumbraVerifyFingerprint($s), $fp);
}
foreach (array('query' => 'SELECT 2 FROM DUAL', 'reportSnippet' => 'y', 'reportSubtitle' => 'sub', 'noLimit' => true,
               'calcColumns' => array(array('name' => 'A', 'f' => '1+2')), 'aKeyNobodyKnowsYet' => 1) as $k => $v) {
    $s = $base; $s[$k] = $v;
    ok("F4 $k counts", penumbraVerifyFingerprint($s) !== $fp);
}
$s = $base; $s = array_reverse($s, true);
eq('F5 key order', penumbraVerifyFingerprint($s), $fp);
$s = $base; $s['reportSubtitle'] = null; $s['x'] = ''; $s['y'] = array();
eq('F6 null, empty string and empty list are missing', penumbraVerifyFingerprint($s), $fp);
$a = $base; $a['n'] = 25; $b = $base; $b['n'] = '25';
eq('F7 25 and "25"', penumbraVerifyFingerprint($a), penumbraVerifyFingerprint($b));
$a = $base; $a['n'] = true; $b = $base; $b['n'] = 'true';
ok('F8 true is not the text "true" (vfysweep)', penumbraVerifyFingerprint($a) !== penumbraVerifyFingerprint($b));
$a = $base; $a['noLimit'] = false; $b = $base; $b['noLimit'] = 'false';
ok('F8b false is not the text "false"', penumbraVerifyFingerprint($a) !== penumbraVerifyFingerprint($b));
$a = $base; $a['calcColumns'] = array(array('name' => 'A'), array('name' => 'B'));
$b = $base; $b['calcColumns'] = array(array('name' => 'B'), array('name' => 'A'));
ok('F9 list order counts', penumbraVerifyFingerprint($a) !== penumbraVerifyFingerprint($b));
$a = $base; $a['calcColumns'] = array(array('name' => 'A', 'f' => '1+1'));
$b = $base; $b['calcColumns'] = array(array('f' => '1+1', 'name' => 'A'));
eq('F10 nested key order', penumbraVerifyFingerprint($a), penumbraVerifyFingerprint($b));
ok('F11 not JSON is hashed raw', penumbraVerifyFingerprint('ENC:abc') !== penumbraVerifyFingerprint('ENC:abd'));
eq('F12 not JSON is stable', penumbraVerifyFingerprint('ENC:abc'), penumbraVerifyFingerprint('ENC:abc'));
eq('F13 only look keys = empty', penumbraVerifyFingerprint(array('theme' => 'x')), penumbraVerifyFingerprint(array()));
ok('F14 false is not missing (any other switch)', penumbraVerifyFingerprint(array('someSwitch' => false)) !== penumbraVerifyFingerprint(array()));
// (vfyopen) the row limit switch is hashed as the page reads it: yes or no
$fpNo = penumbraVerifyFingerprint(array('query' => 'q')); $fpYes = penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => true));
eq('F14b no noLimit key = false = 0 = empty', array(penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => false)), penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => 0)), penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => ''))), array($fpNo, $fpNo, $fpNo));
eq('F14c "0", 1 and "true" are a yes to the page', array(penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => '0')), penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => 1)), penumbraVerifyFingerprint(array('query' => 'q', 'noLimit' => 'true'))), array($fpYes, $fpYes, $fpYes));
ok('F14d yes is not no', $fpYes !== $fpNo);
eq('F14e an encrypted state is left as it is', penumbraVerifyFingerprint('{"encrypted":true,"data":"x"}'), hash('sha256', json_encode(array('data' => 'x', 'encrypted' => true))));
$a = $base; $a['query'] = "SELECT 1 FROM DUAL ";
ok('F15 a space in the SQL counts', penumbraVerifyFingerprint($a) !== $fp);
$a = $base; $a['deep'] = array('k' => array('z' => null, 'a' => 1));
$b = $base; $b['deep'] = array('k' => array('a' => '1'));
eq('F16 deep null dropped, deep scalar coerced', penumbraVerifyFingerprint($a), penumbraVerifyFingerprint($b));

/* ---- ids and lists ---- */
eq('I1', penumbraVerifyId(' JDoe@NCSU.edu '), 'jdoe');
eq('I2', penumbraVerifyId('j doe'), '');
eq('I3', penumbraVerifyId('x@gmail.com'), '');
eq('I4', penumbraVerifyCleanIds(array('A', 'a', 'b@ncsu.edu', '', 'bad id', array('x'), 7)), array('a', 'b', '7'));
eq('I5 cap', count(penumbraVerifyCleanIds(range(1, 30))), PENUMBRA_VERIFY_MAX_REVIEWERS);
eq('I6 not a list', penumbraVerifyCleanIds('abc'), array());
eq('M1 merge add', penumbraVerifyMerge(array('a', 'c'), array('a'), array('a', 'b')), array('a', 'c', 'b'));
eq('M2 merge remove', penumbraVerifyMerge(array('a', 'c'), array('a', 'c'), array('c')), array('c'));
eq('M3 no base', penumbraVerifyMerge(array('a', 'c'), null, array('b')), array('b'));
eq('M4 untouched stays', penumbraVerifyMerge(array('a', 'z'), array('a'), array('a')), array('a', 'z'));
eq('N1', penumbraVerifyMonths(null), 12);
eq('N2', penumbraVerifyMonths('0'), 0);
eq('N3', penumbraVerifyMonths(-1), 12);
eq('N4', penumbraVerifyMonths(61), 12);
eq('N5', penumbraVerifyMonths('24'), 24);
eq('N6', penumbraVerifyMonths('abc'), 12);
eq('D1 due', date('Y-m-d', penumbraVerifyDue(strtotime('2026-01-31 10:00'), 1)), '2026-02-28');
eq('D2 due', date('Y-m-d', penumbraVerifyDue(strtotime('2026-12-13 10:00'), 12)), '2027-12-13');
eq('D3 due leap', date('Y-m-d', penumbraVerifyDue(strtotime('2028-02-29 10:00'), 12)), '2029-02-28');
eq('T1', penumbraVerifyTs(''), null);
eq('T2', penumbraVerifyTs('nonsense'), null);
ok('T3', penumbraVerifyTs('2026-12-13 09:30') === strtotime('2026-12-13 09:30'));

/* ---- status ---- */
$now = strtotime('2026-12-13 12:00');
$F = str_repeat('a', 64); $G = str_repeat('b', 64);
$S = function ($revs, $row, $viewer = '', $fp = null, $owner = 'own') use ($now, $F) {
    // (vfysweep) $row null = the usual case, the owner is on record as the author of this version; array() = no record
    $fpU = $fp === null ? $F : $fp;
    if ($row === null) $row = array('author_id' => $owner, 'author_hash' => $fpU);
    elseif (!array_key_exists('author_hash', $row) && !empty($row)) $row += array('author_id' => $owner, 'author_hash' => $fpU);
    return penumbraVerifyStatus(array('fingerprint' => $fpU, 'owner' => $owner, 'reviewers' => $revs, 'row' => $row, 'viewer' => $viewer), $now);
};
$r = function ($uid, $hash = '', $at = '') { return array('uid' => $uid, 'ok_hash' => $hash, 'ok_at' => $at, 'ok_note' => $hash ? 'note of ' . $uid : ''); };

$s = $S(array(), null, 'own');
eq('S1 no reviewers', array($s['state'], $s['badge'], $s['viewer']['why']), array('none', false, 'no_reviewers'));

$s = $S(array($r('rev')), null, 'rev');
eq('S2 first: pending', array($s['state'], $s['first'], $s['waiting'], $s['author']), array('pending', true, array('rev'), 'own'));
eq('S2 reviewer can', $s['viewer'], array('uid' => 'rev', 'is' => 'reviewer', 'can' => true, 'why' => ''));
$s = $S(array($r('rev')), null, 'own');
eq('S3 owner = author cannot', $s['viewer'], array('uid' => 'own', 'is' => 'owner', 'can' => false, 'why' => 'author'));
$s = $S(array($r('rev')), null, 'zed');
eq('S4 stranger', $s['viewer'], array('uid' => 'zed', 'is' => '', 'can' => false, 'why' => 'not_listed'));

$s = $S(array($r('rev', $F, '2026-12-01 09:00')), null, 'rev');
eq('S5 verified', array($s['state'], $s['badge'], $s['by'], $s['since'], $s['due'], $s['due_soon']), array('verified', true, array('rev'), '2026-12-01 09:00', '2027-12-01', false));
eq('S5 still can (still correct)', $s['viewer']['can'], true);
eq('S5 note shown', $s['people'][1]['note'], 'note of rev');

$s = $S(array($r('rev', $G, '2026-12-01 09:00')), null, 'rev');
eq('S6 changed since', array($s['state'], $s['first'], $s['waiting']), array('pending', false, array('rev')));
eq('S6 stale note hidden', array($s['people'][1]['note'], $s['people'][1]['at']), array('', ''));

$s = $S(array($r('rev', $F, '2025-12-13 11:59')), null);
eq('S7 expired at 12 months', array($s['state'], $s['badge'], $s['due']), array('expired', false, '2026-12-13'));
$s = $S(array($r('rev', $F, '2025-12-14 11:59')), null);
eq('S8 a day left: due soon', array($s['state'], $s['due_soon']), array('verified', true));
$s = $S(array($r('rev', $F, '2020-01-01 00:00')), array('expiry_months' => 0));
eq('S9 never expires', array($s['state'], $s['due'], $s['due_soon']), array('verified', '', false));
$s = $S(array($r('rev', $F, '2026-06-01 00:00')), array('expiry_months' => 6));
eq('S10 six months', $s['state'], 'expired');
$s = $S(array($r('rev', $F, '')), null);
eq('S11 approval with no date is expired', $s['state'], 'expired');

// two reviewers: all must approve; the oldest approval sets the clock
$s = $S(array($r('r1', $F, '2026-12-01 09:00'), $r('r2')), null);
eq('S12 one of two', array($s['state'], $s['waiting'], $s['by']), array('pending', array('r2'), array('r1')));
$s = $S(array($r('r1', $F, '2026-12-01 09:00'), $r('r2', $F, '2026-03-01 09:00')), null);
eq('S13 both; oldest', array($s['state'], $s['since'], $s['due']), array('verified', '2026-03-01 09:00', '2027-03-01'));

// a reviewer made the change: the owner and the other reviewers approve
$row = array('author_id' => 'r1', 'author_hash' => $F);
$s = $S(array($r('r1'), $r('r2', $F, '2026-12-01 09:00')), $row, 'r1');
eq('S14 reviewer-author: owner still missing', array($s['state'], $s['waiting'], $s['viewer']['why']), array('pending', array('own'), 'author'));
$row2 = $row + array('owner_ok_hash' => $F, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-02 09:00');
$s = $S(array($r('r1'), $r('r2', $F, '2026-12-01 09:00')), $row2, 'own');
eq('S15 owner + other reviewer', array($s['state'], $s['by']), array('verified', array('own', 'r2')));
$s = $S(array($r('r1')), $row2, 'own');
eq('S16 only reviewer is the author: the owner alone', array($s['state'], $s['by']), array('verified', array('own')));
$s = $S(array($r('r1', $F, '2026-12-01 09:00')), $row, 'r1');
eq('S17 an author\'s own approval does not count', array($s['state'], $s['waiting']), array('pending', array('own')));

// (vfysweep) the author record belongs to another version: nobody is excused (it was "the owner", and an editor who
// was the only reviewer then verified their own change alone)
$s = $S(array($r('r1', $F, '2026-12-01 09:00')), array('author_id' => 'r1', 'author_hash' => $G));
eq('S18 stale author record: everyone approves', array($s['author'], $s['state'], $s['waiting']), array('', 'pending', array('own')));
$s = $S(array($r('ed', $F, '2026-12-01 09:00')), array(), 'ed');
eq('S18b no record at all: the only reviewer cannot verify alone', array($s['state'], $s['waiting'], $s['viewer']['can']), array('pending', array('own'), true));
$s = $S(array($r('ed', $F, '2026-12-01 09:00')), array('author_id' => '', 'author_hash' => $F, 'owner_ok_hash' => $F, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-02 09:00'), 'own');
eq('S18c nobody on record for this version: owner and reviewer both count', array($s['state'], $s['by'], $s['author']), array('verified', array('own', 'ed'), ''));
$s = $S(array($r('rev', $F, '2026-12-08 12:00')), array('expiry_months' => 1));
eq('S18d one month, 5 days in: not due soon yet', array($s['state'], $s['due_soon']), array('verified', false));
$s = $S(array($r('rev', $F, '2026-11-20 12:00')), array('expiry_months' => 1));
eq('S18e one month, 7 days left: due soon', array($s['state'], $s['due_soon']), array('verified', true));
// an editor who is neither owner nor reviewer made the change: everyone approves
$row = array('author_id' => 'adm', 'author_hash' => $F);
$s = $S(array($r('r1', $F, '2026-12-01 09:00')), $row, 'adm');
eq('S19 outside author', array($s['state'], $s['waiting'], $s['viewer']['why']), array('pending', array('own'), 'not_listed'));
// the owner's approval was given by a former owner
$row = array('author_id' => 'r1', 'author_hash' => $F, 'owner_ok_hash' => $F, 'owner_ok_by' => 'old', 'owner_ok_at' => '2026-12-02 09:00');
$s = $S(array($r('r1')), $row);
eq('S20 former owner\'s approval', array($s['state'], $s['waiting']), array('pending', array('own')));
// the owner is also listed as a reviewer: once, as the owner
$s = $S(array($r('own', $F, '2026-12-01 09:00')), null);
eq('S21 owner listed as reviewer is no reviewer', $s['state'], 'none');
$s = $S(array($r('rev', $F, '2026-12-01 09:00')), null, '', '');
eq('S22 no fingerprint never verifies', $s['state'], 'pending');
$s = $S(array($r('REV@ncsu.edu', $F, '2026-12-01 09:00')), null, 'Rev');
eq('S23 ids fold', array($s['state'], $s['viewer']['is']), array('verified', 'reviewer'));
$s = $S(array($r('rev', $F, '2026-12-01 09:00'), 'junk', array('uid' => '')), null);
eq('S24 junk rows ignored', array($s['state'], count($s['people'])), array('verified', 2));

/* ---- what a page gets ---- */
$s = $S(array($r('rev', $G, '2026-12-01 09:00')), null, 'zed');
eq('P1 a reader of a pending report sees nothing', penumbraVerifyForPage($s, false), array('state' => 'none', 'badge' => false, 'listed' => false, 'manage' => false));
$p = penumbraVerifyForPage($s, true);
eq('P2 a manager sees it', array($p['state'], $p['listed'], $p['manage'], isset($p['people'])), array('pending', true, true, true));
$s = $S(array($r('rev', $F, '2026-12-01 09:00')), null, 'zed');
$p = penumbraVerifyForPage($s, false);
eq('P3 a reader of a verified report: badge, names, no notes', array($p['state'], $p['by'], isset($p['people']), isset($p['waiting'])), array('verified', array('rev'), false, false));
ok('P3b no note anywhere', strpos(json_encode($p), 'note of') === false);
$s = $S(array($r('rev', $G)), null, 'rev');
$p = penumbraVerifyForPage($s, false);
eq('P4 a reviewer is listed', array($p['listed'], $p['manage'], $p['viewer']['can']), array(true, false, true));

/* ---- names, lists, mail ---- */
eq('L1', penumbraVerifyListed(array()), '');
eq('L2', penumbraVerifyListed(array('A')), 'A');
eq('L3', penumbraVerifyListed(array('A', 'B')), 'A and B');
eq('L4', penumbraVerifyListed(array('A', 'B', 'C')), 'A, B and C');
eq('NM1', penumbraVerifyName('jd', array('jd' => array('fname' => 'Jane', 'lname' => 'Doe', 'pname' => ''))), 'Jane Doe');
eq('NM2 preferred', penumbraVerifyName('jd', array('jd' => array('fname' => 'Jane', 'lname' => 'Doe', 'pname' => 'JJ'))), 'JJ Doe');
eq('NM3 unknown', penumbraVerifyName('jd', array()), 'jd');
$s = $S(array($r('r1'), $r('r2')), null);
eq('MT1 everyone but who changed it', penumbraVerifyMailTo($s, 'own'), array('r1', 'r2'));
eq('MT2', penumbraVerifyMailTo($s, 'R1'), array('own', 'r2'));
eq('MT3 an outside editor', penumbraVerifyMailTo($s, 'adm'), array('own', 'r1', 'r2'));
if (function_exists('penumbra_email_open')) {
    foreach (array('review', 'added', 'removed') as $kind) {
        $m = penumbraVerifyMail($kind, '<b>Awards</b> & "more"', 'awd<x>', array('who' => 'Al <script>', 'what' => 'Changed: SQL <1>'));
        ok("ML $kind subject", strpos($m['subject'], '[Penumbra] ') === 0 && strpos($m['subject'], 'Awards & "more"') !== false, $m['subject']);
        ok("ML $kind no raw markup from data", strpos($m['html'], '<script>') === false && strpos($m['html'], 'awd<x>') === false && strpos($m['html'], '<b>Awards') === false);
        ok("ML $kind closes", substr($m['html'], -14) === '</body></html>');
        if ($kind !== 'removed') ok("ML $kind link", strpos($m['html'], 'index.php?id=awd%3Cx%3E&amp;verify=1') !== false);
    }
    $m = penumbraVerifyMail('review', '', 'abc', array());
    ok('ML empty title falls back to the id, no who = Someone', strpos($m['subject'], 'abc') !== false && strpos($m['html'], 'Someone changed') !== false);
} else { ok('ML email shell present', false); }

/* ---- DDL ---- */
$ddl = penumbraVerifyDdl('NC_REPORTING', 'ORIED_RO');
$types = array(); foreach ($ddl as $d) { $types[$d['type']] = isset($types[$d['type']]) ? $types[$d['type']] + 1 : 1; }
eq('DDL1 shape', $types, array('TABLE' => 2, 'INDEX' => 1, 'COMMENT' => 5, 'GRANT' => 2));
$all = ''; foreach ($ddl as $d) $all .= $d['sql'] . "\n";
ok('DDL2 cascade', substr_count($all, 'REFERENCES NC_REPORTING.PENUMBRA_REPORTS (ID) ON DELETE CASCADE') === 2);
ok('DDL3 no statement ends in ;', !preg_match('/;\s*$/m', $all));
ok('DDL4 comment quotes doubled', strpos($all, "each one''s latest") !== false && !preg_match("/IS '[^']*[^']'[^'\n]/", $all));
ok('DDL5 default months', strpos($all, 'EXPIRY_MONTHS  NUMBER(3) DEFAULT 12 NOT NULL') !== false);

/* ---- with a connection: a fake one ---- */
class FakeStmt {
    public $sql; public $binds = array(); public $rows = array(); public $db;
    function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    function bindValue($k, $v, $t = null) { $this->binds[$k] = $v; }
    function execute() {
        $this->db->log[] = array($this->sql, $this->binds);
        if ($this->db->boom) throw new Exception('ORA-00942: table or view does not exist');
        if (strpos($this->sql, 'FROM PENUMBRA_AUDIT') !== false) $this->rows = $this->db->audit;
        elseif (strpos($this->sql, 'FROM PENUMBRA_REPORT_REVIEWERS') !== false) $this->rows = $this->db->revs;
        elseif (strpos($this->sql, 'FROM PENUMBRA_REPORT_VERIFY') !== false) $this->rows = $this->db->row ? array($this->db->row) : array();
        return true;
    }
    function fetch($m = null) { return array_shift($this->rows) ?: false; }
}
class FakeDb { public $log = array(); public $revs = array(); public $row = null; public $audit = array(); public $boom = false; function prepare($sql) { return new FakeStmt($this, $sql); } }
$db = new FakeDb();
eq('C1 no reviewers: one read', penumbraVerifyRead($db, 5), array('reviewers' => array(), 'row' => null));
eq('C1b', count($db->log), 1);
$db = new FakeDb(); $db->boom = true;
eq('C2 quiet read', penumbraVerifyReadQuiet($db, 5), null);
$st1 = array('query' => 'A'); $st2 = array('query' => 'B'); $st1look = array('query' => 'A', 'theme' => 'z');
eq('C3 change with missing tables', penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'own'), null);
$db = new FakeDb();
eq('C4 look-only change: nothing read', array(penumbraVerifyNoteChange($db, 5, 'own', $st1, $st1look, 'own'), count($db->log)), array(null, 0));
eq('C5 no reviewers: nothing written', array(penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'own'), count($db->log)), array(null, 1));
$db = new FakeDb();
$db->revs = array(array('UNITY_ID' => 'rev', 'OK_HASH' => penumbraVerifyFingerprint($st1), 'OK_AT_TXT' => date('Y-m-d H:i', $now - 86400), 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$vrow = function ($author, $hash) { return array('EXPIRY_MONTHS' => 12, 'OWNER_OK_HASH' => '', 'OWNER_OK_BY' => '', 'OWNER_OK_AT_TXT' => '', 'OWNER_OK_NOTE' => '', 'AUTHOR_ID' => $author, 'AUTHOR_HASH' => $hash); };
$db->row = $vrow('own', penumbraVerifyFingerprint($st1));
$c = penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'Own', $now);
ok('C6 change on a verified report', is_array($c) && $c['was_verified'] === true && $c['to'] === array('rev') && $c['status']['state'] === 'pending', $c);
$wrote = null; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $wrote = $l[1]; }
eq('C6b author written', $wrote, array(':who' => 'own', ':fp' => penumbraVerifyFingerprint($st2), ':report_id' => 5));
// (vfysave) the Save dialog asks first: the same answer, nothing written
$dbD = new FakeDb(); $dbD->revs = $db->revs; $dbD->row = $vrow('own', penumbraVerifyFingerprint($st1));
$cD = penumbraVerifyNoteChange($dbD, 5, 'own', $st1, $st2, 'Own', $now, true);
$wroteD = 0; foreach ($dbD->log as $l) { if (preg_match('/^\s*(UPDATE|INSERT|DELETE|MERGE)/i', $l[0])) $wroteD++; }
eq('C6c asked ahead (dry): same answer, no write', array(is_array($cD) ? array($cD['was_verified'], $cD['to'], $cD['status']['state']) : null, $wroteD), array(array(true, array('rev'), 'pending'), 0));
eq('C6d asked ahead, a look-only change: nothing', penumbraVerifyNoteChange($dbD, 5, 'own', $st1, $st1look, 'own', $now, true), null);
ok('C6e asked ahead, a sealed save: a change', is_array(penumbraVerifyNoteChange($dbD, 5, 'own', json_encode($st1), 'sealed:abc', 'own', $now, true)));
$db->revs[0]['OK_HASH'] = penumbraVerifyFingerprint($st2);
eq('C7 back on an approved version: no mail', penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'own', $now), null);
// (vfysweep) a change on top of a change nobody approved, by someone else: nobody is excused, the earlier author is told
$db = new FakeDb();
$db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => '', 'OK_AT_TXT' => '', 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('r1', penumbraVerifyFingerprint($st1));
$c = penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'own', $now);
$wrote = null; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $wrote = $l[1]; }
ok('C9 stacked changes: nobody on record', is_array($c) && $wrote[':who'] === null && $c['status']['author'] === '' && $c['status']['waiting'] === array('own', 'r1'), $c);
ok('C9b the earlier author is newly asked', is_array($c) && $c['was_verified'] === false && $c['to_new'] === array('r1'), $c);
$db = new FakeDb(); $db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => '', 'OK_AT_TXT' => '', 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('r1', penumbraVerifyFingerprint($st1));
$c = penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'r1', $now);
$wrote = null; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $wrote = $l[1]; }
ok('C9c the same author again stays the author; nobody new to tell', is_array($c) && $wrote[':who'] === 'r1' && $c['to_new'] === array(), $c);
// (vfysweep) a rollback by someone else onto the version everyone else approved: verified again, as before
$db = new FakeDb();
$db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => penumbraVerifyFingerprint($st1), 'OK_AT_TXT' => date('Y-m-d H:i', $now - 86400), 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('r1', penumbraVerifyFingerprint($st2));
$c = penumbraVerifyNoteChange($db, 5, 'own', $st2, $st1, 'own', $now);
$wrote = null; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $wrote = $l[1]; }
ok('C9d the owner rolls back a reviewer\'s change: verified, the owner on record', $c === null && $wrote[':who'] === 'own', array($c, $wrote));
$s = $S(array($r('rev', $F, '2026-12-01 09:00')), array(), '', null, 'system');
eq('S18f an owner that is nobody is not asked, and one person alone verifies nothing (vfytop10 #7)', array($s['state'], $s['by'], count($s['people']), $s['lone']), array('pending', array('rev'), 1, true));
$s = $S(array($r('rev', $F, '2026-12-01 09:00'), $r('r2', $F, '2026-12-01 09:00')), array(), '', null, 'system');
eq('S18g ...two reviewers do', array($s['state'], $s['lone']), array('verified', false));
$s = $S(array($r('rev', $F, '2026-12-01 09:00')), array('author_id' => 'own', 'author_hash' => $F));
eq('S18h owner + one reviewer is two people', array($s['state'], $s['lone']), array('verified', false));
$tr = -1; $n = penumbraVerifySend(null, array('a'), array('subject' => 's', 'html' => 'h'), function () { return false; }, $tr);
eq('C8b refused by the relay: tried 1, took 0', array($n, $tr), array(0, 1));
// (vfysweep) the first reviewer: who made this version is put on record from the audit
$stamp = function ($audit) { $db = new FakeDb(); $db->audit = $audit; penumbraVerifyStampAuthor($db, 5, 'ffff'); $w = 'none'; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $w = $l[1][':who']; } return $w; };
eq('C10 one person ever saved it: that person', $stamp(array(array('N' => 1, 'U' => 'own'))), 'own');
eq('C10b several did: nobody', $stamp(array(array('N' => 2, 'U' => 'adm'))), null);
eq('C10c the audit says nothing: nobody', $stamp(array()), null);
$db = new FakeDb(); $db->boom = true; penumbraVerifyStampAuthor($db, 5, 'ffff'); ok('C10d never throws', true);
// (vfysweep) can the reviewer open it: by their own rights, not the caller's
if (!function_exists('userCanAccessReport')) { function userCanAccessReport($c, $rid, $u, $ouc, $adm) { $GLOBALS['seenInside'] = array($GLOBALS['isAdmin'], $GLOBALS['userGrants']); return !empty($GLOBALS['isAdmin']) || !empty($GLOBALS['userGrants']); } }
$GLOBALS['isAdmin'] = true; $GLOBALS['userGrants'] = array('reports' => array('x*'));
eq('C11 a caller who is admin with grants lends neither', penumbraVerifyCanOpen(null, 5, 'jdoe', '', array('boss')), false);
eq('C11b inside the check: no admin, no grants', $GLOBALS['seenInside'], array(false, array()));
eq('C11c the caller\'s own are back', array($GLOBALS['isAdmin'], $GLOBALS['userGrants']), array(true, array('reports' => array('x*'))));
eq('C11d an app admin opens every report', penumbraVerifyCanOpen(null, 5, 'Boss', '', array('BOSS')), true);
eq('C11e nobody', penumbraVerifyCanOpen(null, 5, '', '', array()), false);
$sent = array();
$n = penumbraVerifySend(null, array('a', 'B@ncsu.edu', 'bad id'), array('subject' => 's', 'html' => 'h'), function ($to, $s, $h) use (&$sent) { $sent[] = $to; return true; });
eq('C8 send', array($n, $sent), array(2, array('a@ncsu.edu', 'b@ncsu.edu')));

// (vfytop10 #10) a reviewer changes the report and puts the approved version back: the owner's authorship holds again
$db = new FakeDb(); $fp1 = penumbraVerifyFingerprint($st1); $fp2 = penumbraVerifyFingerprint($st2);
$db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => $fp1, 'OK_AT_TXT' => date('Y-m-d H:i', $now - 86400), 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('r1', $fp2);
$db->audit = array(array('A' => json_encode(array('fingerprint' => $fp1, 'author' => 'own'))), array('A' => json_encode(array('fingerprint' => 'other', 'author' => 'zed'))));
$c = penumbraVerifyNoteChange($db, 5, 'own', $st2, $st1, 'r1', $now);
$wrote = null; $sqlW = ''; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) { $wrote = $l[1]; $sqlW = $l[0]; } }
ok('T10a the reviewer rolls back their own change: verified, the owner on record again', $c === null && $wrote[':who'] === 'own', array($c, $wrote));
ok('T9a a change on a pending report keeps the clock (vfytop10 #9)', strpos($sqlW, 'NVL(AUTHOR_AT, SYSDATE)') !== false, $sqlW);
$db->audit = array(array('A' => json_encode(array('fingerprint' => $fp1, 'author' => 'own'))), array('A' => json_encode(array('fingerprint' => $fp1, 'author' => 'r1'))));
eq('T10b two authors on record for one version: none', penumbraVerifyAuthorOf($db, 5, $fp1), '');
$db->audit = array(array('A' => json_encode(array('fingerprint' => $fp1, 'author' => ''))));
eq('T10c approved with nobody excused: none', penumbraVerifyAuthorOf($db, 5, $fp1), '');
// no audit row: a rollback by the reviewer stays pending (nobody is guessed)
$db = new FakeDb(); $db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => $fp1, 'OK_AT_TXT' => date('Y-m-d H:i', $now - 86400), 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('r1', $fp2);
$c = penumbraVerifyNoteChange($db, 5, 'own', $st2, $st1, 'r1', $now);
ok('T10d no record of the old author: pending', is_array($c) && $c['status']['state'] === 'pending', $c);
// a change on a VERIFIED report restarts the clock
$db = new FakeDb(); $db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => $fp1, 'OK_AT_TXT' => date('Y-m-d H:i', $now - 86400), 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$db->row = $vrow('own', $fp1);
penumbraVerifyNoteChange($db, 5, 'own', $st1, $st2, 'own', $now);
$sqlW = ''; foreach ($db->log as $l) { if (strpos($l[0], 'SET AUTHOR_ID') !== false) $sqlW = $l[0]; }
ok('T9b a change on a verified report starts the clock', strpos($sqlW, 'AUTHOR_AT = SYSDATE') !== false, $sqlW);
// (vfytop10 #4) content from other reports
$o = penumbraVerifyOutside(json_encode(array('query' => 'select 1', 'snippet' => "tile|{\"type\":\"stat\",\"report\":\"Rpt-X\"}\nembed|other-one?show=header\ntile|{\"report\": \"self\"}")), 'SELF');
eq('T4a other reports named by tiles and embeds, not itself', $o, array('reports' => array('rpt-x', 'other-one'), 'url' => false, 'imports' => false));
$o = penumbraVerifyOutside(json_encode(array('a' => array('b' => 'tile|{"type":"table","url":"data.php?x=1"}'))));
eq('T4b a tile fed by a web address', $o, array('reports' => array(), 'url' => true, 'imports' => false));
eq('T4c nothing outside', penumbraVerifyOutside(json_encode(array('query' => 'select report from t'))), array('reports' => array(), 'url' => false, 'imports' => false));
eq('T4d encrypted or unreadable: nothing claimed', array(penumbraVerifyOutside('{"encrypted":true,"data":"x"}'), penumbraVerifyOutside('nope')), array(array('reports' => array(), 'url' => false, 'imports' => false), array('reports' => array(), 'url' => false, 'imports' => false)));
$pg = penumbraVerifyForPage($S(array($r('rev', $F, '2026-12-01 09:00')), array(), 'rev', null, 'system'), false);
eq('T7 the page is told it is one person alone', $pg['lone'], true);

// (vfyopen) a Short ID rename: the owner and reviewers hear of it, not whoever renamed it
$db = new FakeDb(); $db->revs = array(array('UNITY_ID' => 'r1', 'OK_HASH' => 'x', 'OK_AT_TXT' => '', 'OK_NOTE' => '', 'ADDED_BY' => 'own', 'ADDED_AT_TXT' => ''));
$got = array();
$n = function_exists('penumbra_email_open') ? penumbraVerifyNoteRename($db, 5, 'own', 'My <b>report</b>', 'old-id', 'new-id', 'own', function ($to, $sub, $html) use (&$got) { $got[] = array($to, $sub, $html); return true; }) : -1;
if ($n >= 0) {
    ok('N1 rename: the reviewer is told, the renamer is not', $n === 1 && count($got) === 1 && strpos($got[0][0], 'r1') === 0, $got ? $got[0][0] : $n);
    ok('N2 the mail names both IDs and links the new one', strpos($got[0][2], 'old-id') !== false && strpos($got[0][2], 'new-id') !== false && strpos($got[0][2], 'id=new-id') !== false && strpos($got[0][1], 'My report') !== false, $got[0][1]);
} else echo "(no email shell: rename mail checks skipped)\n";
$db = new FakeDb();
eq('N3 no reviewers: nobody is mailed', penumbraVerifyNoteRename($db, 5, 'own', 'T', 'a', 'b', 'x', function () { return true; }), 0);

// (vfyrest) formulas count, though their settings are look-only
$base = array('query' => 'q', 'columnSummaries' => array('A' => 'sum'), 'pivot' => array('rows' => array('X'), 'aggFormulas' => array(array('label' => 'Net', 'formula' => '{A}-{B}'))));
$fb = penumbraVerifyFingerprint($base);
$v = $base; $v['pivot']['rows'] = array('Y'); $v['columnSummaries'] = array('A' => 'avg');
eq('R1 the pivot\'s layout and the summaries are still a look', penumbraVerifyFingerprint($v), $fb);
$v = $base; $v['pivot']['aggFormulas'][0]['formula'] = '{A}*2';
ok('R2 a pivot value formula counts', penumbraVerifyFingerprint($v) !== $fb);
$v = $base; $v['columnSummaryFormulas'] = array('A' => 'SUM({A})/2');
ok('R3 a summary formula counts', penumbraVerifyFingerprint($v) !== $fb);
$v = $base; $v['columnSummaryFormulas'] = array(); $w2 = $base; $w2['columnSummaryFormulas'] = array('A' => '');
eq('R4 no formula, an empty list and an empty formula are the same', array(penumbraVerifyFingerprint($v), penumbraVerifyFingerprint($w2)), array($fb, $fb));
$v = array('query' => 'q', 'pivot' => array('settings' => array('aggFormulas' => array(array('label' => 'Net', 'formula' => '{A}-{B}')))));
ok('R5 a pivot kept under "settings" is read too', penumbraVerifyFingerprint($v) !== penumbraVerifyFingerprint(array('query' => 'q')));
eq('R6 an imported file is named', penumbraVerifyOutside(json_encode(array('query' => 'select * from [IMPORT; name=budget] b'))), array('reports' => array(), 'url' => false, 'imports' => true));
eq('R6b the word alone is not one', penumbraVerifyOutside(json_encode(array('query' => 'select IMPORT_DATE from t')))['imports'], false);
// the hourly ceiling on action mails
$db = new FakeDb(); $db->audit = array(array('N' => PENUMBRA_VERIFY_MAIL_HOURLY)); $sent = 0;
eq('R7 over the ceiling: nothing sent', array(penumbraVerifySendLimited($db, 5, 'review', 'rpt', array('a'), array('subject' => 's', 'html' => 'h'), function () use (&$sent) { $sent++; return true; }), $sent), array(-1, 0));
$db = new FakeDb(); $db->audit = array(array('N' => PENUMBRA_VERIFY_MAIL_HOURLY - 1));
eq('R8 under it: sent', array(penumbraVerifySendLimited($db, 5, 'review', 'rpt', array('a', 'b'), array('subject' => 's', 'html' => 'h'), function () use (&$sent) { $sent++; return true; }), $sent), array(2, 2));
$db = new FakeDb(); $db->boom = true; $sent = 0;
eq('R9 the count fails: sent all the same', array(penumbraVerifySendLimited($db, 5, 'review', 'rpt', array('a'), array('subject' => 's', 'html' => 'h'), function () use (&$sent) { $sent++; return true; }), $sent), array(1, 1));
eq('R10 nobody to mail: nothing read', array(penumbraVerifySendLimited($db, 5, 'review', 'rpt', array(), array()), count($db->log)), array(0, 1));

echo "verified: $pass passed, $fail failed\n";
exit($fail ? 1 : 0);
