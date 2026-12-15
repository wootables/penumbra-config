<?php
/**
 * Suite "verified", part "was" (vfywas 2026-12-14): what a report was verified as before its latest change
 * (penumbraVerifyWas) and what a reader is handed of it (penumbraVerifyForPage).
 * Run: php test_was.php <app dir>     Exit 0 = all green, 1 = a red, 2 = could not run.
 */
date_default_timezone_set('America/New_York');
$app = isset($argv[1]) ? rtrim($argv[1], "/\\") : '';
if ($app === '' || !is_file($app . '/penumbra_verified.php')) { fwrite(STDERR, "usage: php test_was.php <app dir>\n"); exit(2); }
require $app . '/penumbra_verified.php';

$pass = 0; $fail = 0;
function ok($name, $cond, $got = null) {
    global $pass, $fail;
    if ($cond) { $pass++; return; }
    $fail++;
    echo "RED  $name" . ($got !== null ? '   got: ' . json_encode($got) : '') . "\n";
}
function eq($name, $got, $want) { ok($name, $got === $want, $got); }

$H1 = str_repeat('a', 64); $H2 = str_repeat('b', 64); $H3 = str_repeat('c', 64);
$NOW = strtotime('2026-12-20 12:00');
$rev = function ($uid, $hash = '', $at = '', $note = '') { return array('uid' => $uid, 'ok_hash' => $hash, 'ok_at' => $at, 'ok_note' => $note, 'added_by' => 'own', 'added_at' => '2026-11-01 09:00'); };
$row = function ($a = array()) { return array_merge(array('expiry_months' => 12, 'owner_ok_hash' => '', 'owner_ok_by' => '', 'owner_ok_at' => '', 'owner_ok_note' => '', 'author_id' => '', 'author_hash' => '', 'author_at' => ''), $a); };
$in = function ($fp, $revs, $r, $owner = 'own', $viewer = '') { return array('fingerprint' => $fp, 'owner' => $owner, 'reviewers' => $revs, 'row' => $r, 'viewer' => $viewer); };
$authors = function ($map) { return function ($h) use ($map) { return isset($map[$h]) ? $map[$h] : array(''); }; };
$was = function ($i, $authorsOf = null) use ($NOW) { return penumbraVerifyWas($i, penumbraVerifyStatus($i, $NOW), $authorsOf); };

/* ---- penumbraVerifyWas ---- */
// the usual pair: the owner wrote version 1, the reviewer approved it, the owner then changed it
$i = $in($H2, array($rev('rev', $H1, '2026-12-14 14:49', 'secret note')), $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')));
eq('W1 changed after a reviewer approved the owner\'s version', $was($i, $authors(array($H1 => array('own')))),
   array('by' => array('rev'), 'since' => '2026-12-14 14:49', 'changed' => '2026-12-18 10:05'));
eq('W2 nobody on record as excused then: the owner never approved it, so it was not verified', $was($i, $authors(array())), null);
eq('W3 no audit to ask: nobody excused', $was($i), null);
eq('W4 an author the audit names who is not the one missing: still not verified', $was($i, $authors(array($H1 => array('rev')))), null);
eq('W5 the audit names two records for that version: one of them makes it verified', $was($i, $authors(array($H1 => array('', 'own')))),
   array('by' => array('rev'), 'since' => '2026-12-14 14:49', 'changed' => '2026-12-18 10:05'));

// everyone approved version 1, nobody excused
$i = $in($H2, array($rev('rev', $H1, '2026-12-10 08:00')), $row(array('owner_ok_hash' => $H1, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-12 09:30', 'author_id' => 'ed', 'author_hash' => $H2, 'author_at' => '2026-12-19 16:00')));
$w = $was($i);
eq('W6 owner and reviewer both approved it: verified by both, since the older approval', $w, array('by' => array('own', 'rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));

eq('W7 a verified report has no "was"', $was($in($H1, array($rev('rev', $H1, '2026-12-14 14:49')), $row(array('author_id' => 'own', 'author_hash' => $H1))), $authors(array($H1 => array('own')))), null);
eq('W8 a first review (nobody ever approved)', $was($in($H1, array($rev('rev')), $row(array('author_id' => 'own', 'author_hash' => $H1))), $authors(array())), null);
// two reviewers, one approved version 1: it was never verified
$i = $in($H2, array($rev('r1', $H1, '2026-12-14 14:49'), $rev('r2')), $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')));
eq('W9 one of two reviewers had approved: never verified', $was($i, $authors(array($H1 => array('own')))), null);
// a reviewer added to a verified report: pending, but nothing was changed
$i = $in($H1, array($rev('r1', $H1, '2026-12-14 14:49'), $rev('r2')), $row(array('author_id' => 'own', 'author_hash' => $H1)));
eq('W10 a new reviewer on a verified report: pending, and no "was"', array(penumbraVerifyStatus($i, $NOW)['state'], $was($i, $authors(array($H1 => array('own'))))), array('pending', null));
// two earlier versions: the newer one was never complete, the older one was
$i = $in($H3, array($rev('r1', $H2, '2026-12-16 11:00'), $rev('r2', $H1, '2026-12-05 11:00')), $row(array('owner_ok_hash' => $H1, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-06 11:00', 'author_id' => 'own', 'author_hash' => $H3, 'author_at' => '2026-12-17 08:00')));
eq('W11 the newer earlier version was half approved and r1\'s older approval is gone: no claim', $was($i, $authors(array($H1 => array(''), $H2 => array('own')))), null);
$i = $in($H3, array($rev('r1', $H1, '2026-12-05 11:00')), $row(array('owner_ok_hash' => $H2, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-16 11:00', 'author_id' => 'r1', 'author_hash' => $H3, 'author_at' => '2026-12-17 08:00')));
eq('W12 newest earlier version first: the owner approved r1\'s change (r1 excused)', $was($i, $authors(array($H2 => array('r1'), $H1 => array('own')))),
   array('by' => array('own'), 'since' => '2026-12-16 11:00', 'changed' => '2026-12-17 08:00'));
eq('W13 ...and when that one does not hold, the older one is tried', $was($i, $authors(array($H2 => array(''), $H1 => array('own')))),
   array('by' => array('r1'), 'since' => '2026-12-05 11:00', 'changed' => '2026-12-17 08:00'));
// the author record is not for the version on show: no date of the change is claimed
$i = $in($H2, array($rev('rev', $H1, '2026-12-14 14:49')), $row(array('author_id' => 'own', 'author_hash' => $H1, 'author_at' => '2026-12-18 10:05')));
$w = $was($i, $authors(array($H1 => array('own'))));
eq('W14 no author record for this version: "changed" is empty', is_array($w) ? $w['changed'] : $w, '');
// an approval older than the review period still "was verified": time is not the question
$i = $in($H2, array($rev('rev', $H1, '2023-01-05 09:00')), $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')));
$w = $was($i, $authors(array($H1 => array('own'))));
eq('W15 an old approval counts', is_array($w) ? $w['since'] : $w, '2023-01-05 09:00');
// a hash of digits only must not turn into a number on the way
$D = str_repeat('7', 64);
$i = $in($H2, array($rev('rev', $D, '2026-12-14 14:49')), $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')));
$asked = array();
$w = penumbraVerifyWas($i, penumbraVerifyStatus($i, $NOW), function ($h) use (&$asked) { $asked[] = $h; return array('own'); });
eq('W16 an all-digit hash is asked for as text', array($asked, is_array($w)), array(array($D), true));
// an owner that is nobody, two reviewers
$i = $in($H2, array($rev('r1', $H1, '2026-12-10 08:00'), $rev('r2', $H1, '2026-12-11 08:00')), $row(array('author_id' => '', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')), 'system');
$w = $was($i);
eq('W17 owner "system": the two reviewers verified it', is_array($w) ? $w['by'] : $w, array('r1', 'r2'));
eq('W18 not pending, whatever the status says', penumbraVerifyWas($i, array('state' => 'expired', 'first' => false)), null);
eq('W19 no fingerprint', penumbraVerifyWas(array('fingerprint' => '', 'owner' => 'own', 'reviewers' => array(), 'row' => null), array('state' => 'pending', 'first' => false)), null);
eq('W20 authorsOf answering rubbish is "nobody excused"', $was($in($H2, array($rev('rev', $H1, '2026-12-14 14:49')), $row(array('owner_ok_hash' => $H1, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-12 09:30', 'author_hash' => $H2))), function ($h) { return 'x'; }) !== null, true);

/* ---- penumbraVerifyForPage ---- */
$i = $in($H2, array($rev('rev', $H1, '2026-12-14 14:49', 'secret note')), $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')), 'own', 'reader');
$s = penumbraVerifyStatus($i, $NOW);
$w = penumbraVerifyWas($i, $s, $authors(array($H1 => array('own'))));
$p = penumbraVerifyForPage($s, false, $w);
eq('P1 a reader of a report changed since it was verified', $p, array('state' => 'pending', 'badge' => false, 'listed' => false, 'manage' => false, 'by' => array(),
   'since' => '', 'due' => '', 'months' => 12, 'was' => array('by' => array('rev'), 'since' => '2026-12-14 14:49', 'changed' => '2026-12-18 10:05')));
ok('P2 ...is told nothing of who is waited on, the author, the people or a note', !isset($p['waiting']) && !isset($p['author']) && !isset($p['people']) && !isset($p['viewer']) && strpos(json_encode($p), 'secret') === false, $p);
eq('P3 without a "was" a reader of a pending report sees nothing, as before', penumbraVerifyForPage($s, false), array('state' => 'none', 'badge' => false, 'listed' => false, 'manage' => false));
eq('P4 ...and with null', penumbraVerifyForPage($s, false, null), array('state' => 'none', 'badge' => false, 'listed' => false, 'manage' => false));
$p = penumbraVerifyForPage($s, true, $w);
ok('P5 someone who manages it gets the "was" beside the usual', $p['listed'] === true && $p['state'] === 'pending' && $p['was'] === $w && isset($p['waiting']) && isset($p['people']), $p);
$i2 = $i; $i2['viewer'] = 'rev';
$p = penumbraVerifyForPage(penumbraVerifyStatus($i2, $NOW), false, $w);
ok('P6 a reviewer too', $p['listed'] === true && isset($p['was']), $p);
// verified: a "was" handed over by mistake is dropped
$iv = $in($H1, array($rev('rev', $H1, '2026-12-14 14:49')), $row(array('author_id' => 'own', 'author_hash' => $H1)), 'own', 'reader');
$p = penumbraVerifyForPage(penumbraVerifyStatus($iv, $NOW), false, array('by' => array('x'), 'since' => '', 'changed' => ''));
ok('P7 a verified report carries no "was"', $p['state'] === 'verified' && !isset($p['was']), $p);
$p = penumbraVerifyForPage(penumbraVerifyStatus($iv, $NOW), true, array('by' => array('x'), 'since' => '', 'changed' => ''));
ok('P8 ...nor for those who manage it', $p['state'] === 'verified' && !isset($p['was']), $p);
// expired
$ie = $in($H1, array($rev('rev', $H1, '2025-12-01 09:00', 'old note')), $row(array('author_id' => 'own', 'author_hash' => $H1)), 'own', 'reader');
$se = penumbraVerifyStatus($ie, $NOW);
eq('P9 a reader of a report whose review ran out', array($se['state'], penumbraVerifyForPage($se, false)),
   array('expired', array('state' => 'expired', 'badge' => false, 'listed' => false, 'manage' => false, 'by' => array('rev'), 'since' => '', 'due' => '2026-12-01', 'months' => 12)));
ok('P10 ...with no note', strpos(json_encode(penumbraVerifyForPage($se, false)), 'old note') === false);
$p = penumbraVerifyForPage($se, true);
ok('P11 expired for those who manage it: as before', $p['listed'] === true && $p['state'] === 'expired' && isset($p['people']), $p);
// a first review
$if = $in($H1, array($rev('rev')), $row(array('author_id' => 'own', 'author_hash' => $H1)), 'own', 'reader');
eq('P12 a reader of a first review sees nothing', penumbraVerifyForPage(penumbraVerifyStatus($if, $NOW), false, null), array('state' => 'none', 'badge' => false, 'listed' => false, 'manage' => false));
// no reviewers
$in0 = $in($H1, array(), null, 'own', 'reader');
$p = penumbraVerifyForPage(penumbraVerifyStatus($in0, $NOW), false, array('by' => array('x'), 'since' => '', 'changed' => ''));
eq('P13 no reviewers: nothing, whatever "was" says', $p, array('state' => 'none', 'badge' => false, 'listed' => false, 'manage' => false));

/* ---- the row read carries the day of the change ---- */
ok('R1 the row SQL reads AUTHOR_AT', strpos(penumbraVerifySqlRow(), "TO_CHAR(AUTHOR_AT, 'YYYY-MM-DD HH24:MI') AS AUTHOR_AT_TXT") !== false);
$src = file_get_contents($app . '/penumbra_verified.php');
ok('R2 penumbraVerifyRead hands it on as author_at', strpos($src, "'author_at' => isset(\$r['AUTHOR_AT_TXT'])") !== false);
ok('R3 penumbraVerifyWasRead never throws: a connection that fails answers null', penumbraVerifyWasRead(new stdClass(), 5, 'own', array('reviewers' => array($rev('rev', $H1, '2026-12-14 14:49')), 'row' => $row(array('author_id' => 'own', 'author_hash' => $H2))), $H2, array('state' => 'pending', 'first' => false)) === null);
eq('R4 ...and asks nothing for a first review or a verified report', array(penumbraVerifyWasRead(null, 5, 'own', array('reviewers' => array(), 'row' => null), $H2, array('state' => 'pending', 'first' => true)), penumbraVerifyWasRead(null, 5, 'own', array(), $H2, array('state' => 'verified'))), array(null, null));
// with a connection that answers: the audit rows give the author excused then
class FakeSt { public $rows; function __construct($r) { $this->rows = $r; } function bindValue() { } function execute() { } function fetch() { return array_shift($this->rows) ?: false; } }
class FakeConn { public $n = 0; public $rows; function __construct($r) { $this->rows = $r; } function prepare($sql) { $this->n++; return new FakeSt($this->rows); } }
$c = new FakeConn(array(array('A' => json_encode(array('fingerprint' => $H1, 'author' => 'OWN', 'note' => ''))), array('A' => 'not json'), array('A' => json_encode(array('fingerprint' => $H3, 'author' => 'x')))));
$data = array('reviewers' => array($rev('rev', $H1, '2026-12-14 14:49')), 'row' => $row(array('author_id' => 'own', 'author_hash' => $H2, 'author_at' => '2026-12-18 10:05')));
$st = penumbraVerifyStatus($in($H2, $data['reviewers'], $data['row']), $NOW);
eq('R5 read through the audit: verified by the reviewer', penumbraVerifyWasRead($c, 5, 'own', $data, $H2, $st), array('by' => array('rev'), 'since' => '2026-12-14 14:49', 'changed' => '2026-12-18 10:05'));
eq('R6 ...with one read', $c->n, 1);

/* ---- vfywas2 (2026-12-14): the approvals on record ---- */
$hist = function ($ev) { return penumbraVerifyHistory($ev); };
$ap = function ($u, $h, $at) { return array('action' => 'REPORT_VERIFY', 'user' => $u, 'at' => $at, 'fingerprint' => $h); };
$wd = function ($u, $all = false) { return array('action' => 'REPORT_VERIFY_WITHDRAW', 'user' => $u, 'all' => $all); };
$was2 = function ($i, $authorsOf, $h) use ($NOW) { return penumbraVerifyWas($i, penumbraVerifyStatus($i, $NOW), $authorsOf, $h); };
eq('H1 history: who approved what, newest date', $hist(array($ap('OWN', $H1, '2026-12-01 09:00'), $ap('rev', $H1, '2026-12-02 09:00'), $ap('rev', $H1, '2026-12-03 09:00'), $ap('rev', $H2, '2026-12-19 17:00'))),
   array('h' . $H1 => array('own' => '2026-12-01 09:00', 'rev' => '2026-12-03 09:00'), 'h' . $H2 => array('rev' => '2026-12-19 17:00')));
eq('H2 a take-back clears what that person approved until then', $hist(array($ap('own', $H1, 'a'), $ap('rev', $H1, 'b'), $wd('rev'), $ap('rev', $H2, 'c'))), array('h' . $H1 => array('own' => 'a'), 'h' . $H2 => array('rev' => 'c')));
eq('H3 a take-back of all clears everything before it', $hist(array($ap('own', $H1, 'a'), $ap('rev', $H1, 'b'), $wd('adm', true), $ap('own', $H2, 'c'))), array('h' . $H2 => array('own' => 'c')));
eq('H4 junk in, nothing out', $hist(array('x', array('action' => 'OTHER', 'user' => 'u', 'fingerprint' => $H1), array('action' => 'REPORT_VERIFY', 'user' => '', 'fingerprint' => $H1), array('action' => 'REPORT_VERIFY', 'user' => 'u', 'fingerprint' => ''))), array());
// owner and reviewer verified H1; editor "ed" saved H2; the reviewer has approved H2, the owner has not yet
$r2 = $row(array('owner_ok_hash' => $H1, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-12 09:30', 'author_id' => 'ed', 'author_hash' => $H2, 'author_at' => '2026-12-19 16:00'));
$i = $in($H2, array($rev('rev', $H2, '2026-12-19 17:00')), $r2);
$ev = array($ap('rev', $H1, '2026-12-10 08:00'), $ap('own', $H1, '2026-12-12 09:30'), $ap('rev', $H2, '2026-12-19 17:00'));
eq('P1 still pending', penumbraVerifyStatus($i, $NOW)['state'], 'pending');
eq('P2 half re-approved, no history: the old gap (nothing)', $was2($i, $authors(array()), null), null);
eq('P3 half re-approved, with the approvals on record: still "was verified"', $was2($i, $authors(array()), $hist($ev)), array('by' => array('own', 'rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));
eq('P4 the history may come as a function', $was2($i, $authors(array()), function () use ($hist, $ev) { return $hist($ev); }), array('by' => array('own', 'rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));
$pg = penumbraVerifyForPage(penumbraVerifyStatus($i, $NOW), false, $was2($i, $authors(array()), $hist($ev)));
eq('P5 the reader keeps the chip', array($pg['state'], isset($pg['was']['by']) ? $pg['was']['by'] : null), array('pending', array('own', 'rev')));
eq('P6 the reviewer had taken H1 back before the change: it was not verified', $was2($i, $authors(array()), $hist(array($ap('rev', $H1, '2026-12-10 08:00'), $ap('own', $H1, '2026-12-12 09:30'), $wd('rev'), $ap('rev', $H2, '2026-12-19 17:00')))), null);
eq('P7 the reviewer never approved H1: not verified', $was2($i, $authors(array()), $hist(array($ap('own', $H1, '2026-12-12 09:30'), $ap('rev', $H2, '2026-12-19 17:00')))), null);
// the owner (author of H1, excused then) holds an older approval; the reviewer moved on: H1 is in nobody's stored approval
$i = $in($H3, array($rev('rev', $H3, '2026-12-19 17:00')), $row(array('owner_ok_hash' => $H2, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-11-20 09:00', 'author_id' => 'ed', 'author_hash' => $H3, 'author_at' => '2026-12-19 16:00')));
eq('P8 a version only the history names', $was2($i, $authors(array($H1 => array('own'))), $hist(array($ap('rev', $H1, '2026-12-10 08:00'), $ap('rev', $H3, '2026-12-19 17:00')))), array('by' => array('rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));
// a reviewer added after the change
$late = $rev('r2'); $late['added_at'] = '2026-12-19 18:00';
$i = $in($H2, array($rev('rev', $H1, '2026-12-10 08:00'), $late), $r2);
eq('P9 a reviewer added after the change does not un-verify what came before', $was2($i, $authors(array()), null), array('by' => array('own', 'rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));
$early = $rev('r2'); $early['added_at'] = '2026-12-15 18:00';
$i = $in($H2, array($rev('rev', $H1, '2026-12-10 08:00'), $early), $r2);
eq('P10 ...one added before it, who had not approved, does', $was2($i, $authors(array()), null), null);
$i = $in($H2, array($rev('rev', $H1, '2026-12-10 08:00'), $late), $row(array('owner_ok_hash' => $H1, 'owner_ok_by' => 'own', 'owner_ok_at' => '2026-12-12 09:30')));
eq('P11 ...and with no record of when it changed, nobody is left out', $was2($i, $authors(array()), null), null);
eq('P12 an approval on record by someone no longer listed counts for nobody', $was2($in($H2, array($rev('rev', $H2, '2026-12-19 17:00')), $row(array('author_id' => 'ed', 'author_hash' => $H2, 'author_at' => '2026-12-19 16:00'))), $authors(array()), $hist(array($ap('gone', $H1, '2026-12-01 08:00'), $ap('rev', $H1, '2026-12-10 08:00')))), null);
eq('P13 the version on show is never its own "was"', $was2($in($H2, array($rev('rev', $H2, '2026-12-19 17:00')), $r2), $authors(array()), $hist(array($ap('rev', $H2, '2026-12-19 17:00'), $ap('own', $H2, '2026-12-01 08:00')))), null);
// the read: approvals and take-backs from the same single query
$c2 = new FakeConn(array(
    array('ID' => 9, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'rev', 'T' => '2026-12-19 17:00', 'A' => json_encode(array('fingerprint' => $H2, 'author' => 'ed')), 'B' => null),
    array('ID' => 5, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'own', 'T' => '2026-12-12 09:30', 'A' => json_encode(array('fingerprint' => $H1, 'author' => '')), 'B' => null),
    array('ID' => 3, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'REV', 'T' => '2026-12-10 08:00', 'A' => json_encode(array('fingerprint' => $H1, 'author' => '')), 'B' => null)));
$d2 = array('reviewers' => array($rev('rev', $H2, '2026-12-19 17:00')), 'row' => $r2);
$s2 = penumbraVerifyStatus(array('fingerprint' => $H2, 'owner' => 'own', 'reviewers' => $d2['reviewers'], 'row' => $r2), $NOW);
eq('P14 read through the audit: half re-approved keeps the chip', penumbraVerifyWasRead($c2, 5, 'own', $d2, $H2, $s2), array('by' => array('own', 'rev'), 'since' => '2026-12-10 08:00', 'changed' => '2026-12-19 16:00'));
eq('P15 ...with one read', $c2->n, 1);
$c3 = new FakeConn(array(
    array('ID' => 9, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'rev', 'T' => '2026-12-19 17:00', 'A' => json_encode(array('fingerprint' => $H2, 'author' => 'ed')), 'B' => null),
    array('ID' => 7, 'ACTION' => 'REPORT_VERIFY_WITHDRAW', 'USER_ID' => 'rev', 'T' => '2026-12-13 09:30', 'A' => null, 'B' => json_encode(array('fingerprint' => $H1, 'all' => false))),
    array('ID' => 5, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'own', 'T' => '2026-12-12 09:30', 'A' => json_encode(array('fingerprint' => $H1, 'author' => '')), 'B' => null),
    array('ID' => 3, 'ACTION' => 'REPORT_VERIFY', 'USER_ID' => 'rev', 'T' => '2026-12-10 08:00', 'A' => json_encode(array('fingerprint' => $H1, 'author' => '')), 'B' => null)));
eq('P16 a take-back on record, rows in any order: no chip', penumbraVerifyWasRead($c3, 5, 'own', $d2, $H2, $s2), null);

echo "was: $pass passed, $fail failed\n";
exit($fail ? 1 : 0);
