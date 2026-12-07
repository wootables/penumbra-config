<?php
// t_diff: change analysis (schedule_runner.php penumbra_diff_normalize_cell). A baseline saved before mssqlcp holds a PINS
// cell's 0x80-0x9F bytes in the old ISO-8859-1 reading (U+0080-U+009F), every later run the Windows-1252 one (’ – €).
// The compare form reads U+0080-U+009F as 1252 on both sides, so the same text is not a "Modified row" once per cell.
require __DIR__ . '/lift.php';
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { echo "  FAIL php notice: $str (line $line)\n"; $GLOBALS['FAIL']++; return true; });
$SR = $STAGE . 'schedule_runner.php';
pnb_lift_load($SR, array('penumbra_diff_c1_as_1252', 'penumbra_diff_normalize_cell'));
pnb_lift_load($LIVE . 'schedule_runner.php', array('penumbra_diff_normalize_cell'), array('penumbra_diff_normalize_cell' => 'base_penumbra_diff_normalize_cell'));
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraCp1252Extras', 'penumbraUtf8Chr', 'penumbraCp1252ByteMap'));
$N = 'penumbra_diff_normalize_cell'; $O = 'base_penumbra_diff_normalize_cell';

$old = "St. Jude Children\u{0092}s \u{0096} \u{0080}5";   // a baseline cell: the old reading of 0x92 0x96 0x80
$new = 'St. Jude Children’s – €5';                       // the same PINS bytes, read now
ok($N($old) === $N($new), 'the old and new readings of one PINS cell compare equal');
ok($O($old) !== $O($new), 'base: they differed (a false Modified row on every such cell, once per task)');
$bm = penumbraCp1252ByteMap(); $bad = array();
for ($b = 0x80; $b <= 0x9F; $b++) {
    $c1 = penumbraUtf8Chr($b);
    $want = isset(penumbraCp1252Extras()[$b]) ? $bm[chr($b)] : $c1;
    if ($N("a{$c1}b") !== "a{$want}b") $bad[] = dechex($b);
}
ok(!$bad, 'each U+0080-U+009F compares as the 1252 character of its byte (the converter\'s own table); the five undefined stay', $bad);
$keep = ''; for ($cp = 0xA0; $cp <= 0xFF; $cp++) $keep .= mb_chr($cp, 'UTF-8');
ok($N($keep) === $keep && $N('Areté ’ 丁 ©') === 'Areté ’ 丁 ©', 'every other character, C2 A0-BF included, is untouched');
$link = '@@HTML<a href="https://oitras.oit.ncsu.edu/resolver/103?id=P12345678" target="_new" title="View the project record (requires proper access)" class="resolver-link">P12345678</a>';
ok($N($link) === $O($link) && $N($link) === 'P12345678', 'a resolver link still compares as its ID');
ok($N($link . " \u{0092}") === $N($link . ' ’'), 'a link cell with a C1 character: both rules at once');
mt_srand(5); $same = true;
$P = array('a', ' ', '<', '>', '"', 'é', '’', '丁', "\u{00A0}", '@@HTML', 'resolver-link', "\xE9");
for ($k = 0; $k < 3000; $k++) { $s = ''; for ($j = mt_rand(0, 10); $j > 0; $j--) $s .= $P[mt_rand(0, count($P) - 1)]; if ($N($s) !== $O($s)) { $same = false; break; } }
ok($same, '3,000 random cells without a C1 character: compared exactly as before');
ok($N(null) === '' && $N(12) === '12', 'NULL and numbers as before');
$cells = array(); for ($k = 0; $k < 200000; $k++) $cells[] = ($k % 10 === 0) ? "Café ’ n°$k" : "Plain value $k";
$t0 = hrtime(true); foreach ($cells as $c) $N($c); $ms = (hrtime(true) - $t0) / 1e6;
$t0 = hrtime(true); foreach ($cells as $c) $O($c); $mo = (hrtime(true) - $t0) / 1e6;
ok($ms < $mo * 3 + 50, sprintf('200,000 cells: %.0f ms (before: %.0f ms)', $ms, $mo));
$src = file_get_contents($SR);
ok(substr_count($src, 'penumbra_diff_normalize_cell($sv)') === 2, 'both sides of the comparison (this run, the baseline) go through it');
done();
