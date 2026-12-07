<?php
// t_conv: the pure functions of mssqlcp (db_connection.php): the Windows-1252 table, one unit's conversion, the T-SQL
// lexer that finds the literals, the read-back of stray bytes. No database.
require __DIR__ . '/lift.php';
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { echo "  FAIL php notice: $str (line $line)\n"; $GLOBALS['FAIL']++; return true; });
$DB = $STAGE . 'db_connection.php';
pnb_lift_load($DB, array('penumbraCp1252Extras', 'penumbraUtf8Chr', 'penumbraCp1252ByteMap', 'penumbraCp1252FromUtf8Map',
    'penumbraCp1252ToUtf8', 'penumbraMssqlUtf8Back', 'penumbraMssqlCp1252Text', 'penumbraMssqlCp1252Sql',
    'penumbraMssqlCp1252IsText', 'penumbraMssqlNameMap', 'penumbraMssqlRekey'));
ok(!pnb_has_def($LIVE . 'db_connection.php', 'penumbraMssqlCp1252Sql') && !pnb_has_def($LIVE . 'db_connection.php', 'penumbraMssqlCp1252Text'),
    'base: no converter before mssqlcp (every statement went out in the bytes it was typed in)');

echo "=== the Windows-1252 table ===\n";
$UNDEF = array(0x81, 0x8D, 0x8F, 0x90, 0x9D);
$bm = penumbraCp1252ByteMap();
$bad = array();
for ($b = 0x80; $b <= 0xFF; $b++) {
    $want = in_array($b, $UNDEF, true) ? mb_convert_encoding(chr($b), 'UTF-8', 'ISO-8859-1') : mb_convert_encoding(chr($b), 'UTF-8', 'Windows-1252');
    if (!isset($bm[chr($b)]) || $bm[chr($b)] !== $want) $bad[] = sprintf('%02X', $b);
}
ok(count($bm) === 128 && !$bad, 'byte map = mbstring\'s Windows-1252 for all 128 bytes (the five it leaves undefined as ISO-8859-1)', $bad);
$bad = array();
if (function_exists('iconv')) {
    for ($b = 0x80; $b <= 0xFF; $b++) {
        if (in_array($b, $UNDEF, true)) continue;
        $i = @iconv('CP1252', 'UTF-8', chr($b));
        if ($i !== $bm[chr($b)]) $bad[] = sprintf('%02X', $b);
    }
    ok(!$bad, 'byte map = iconv\'s CP1252 too (a second, independent table)', $bad);
}
ok(count(penumbraCp1252Extras()) === 27 && array_values(array_diff(range(0x80, 0x9F), array_keys(penumbraCp1252Extras()))) === $UNDEF,
    'the 27 extras sit at every 0x80-0x9F byte but the five undefined ones');
ok(($bm["\x82"] ?? '') === "\u{201A}", 'byte 0x82 reads as U+201A (what PINS made of N\'€\'\'s second byte, measured 2026-12-05)');
$fm = penumbraCp1252FromUtf8Map();
ok(count($fm) === 155, 'way out: 128 + 27 characters', count($fm));
$bad = array();
foreach ($bm as $byte => $u) { if (!isset($fm[$u]) || $fm[$u] !== $byte) $bad[] = hx($byte); }
ok(!$bad, 'way out inverts the byte map for every byte (the 27 extras, the five undefined, 0xA0-0xFF)', $bad);
$bad = array();
for ($cp = 0x80; $cp <= 0x9F; $cp++) { $u = penumbraUtf8Chr($cp); if (!isset($fm[$u]) || $fm[$u] !== chr($cp)) $bad[] = dechex($cp); }
ok(!$bad, 'U+0080-U+009F go out as the byte of the same number (a value once read as ISO-8859-1 gets its byte back)', $bad);
$one = true; foreach ($fm as $u => $b) { if (strlen($b) !== 1 || ord($b) < 0x80 || strlen($u) < 2) $one = false; }
ok($one, 'every converted character is ONE byte >= 0x80, from two or three: no ASCII byte is ever made or lost');
$bad = array();
for ($cp = 0; $cp <= 0xFFFF; $cp += 7) { if ($cp >= 0xD800 && $cp <= 0xDFFF) continue; if (penumbraUtf8Chr($cp) !== mb_chr($cp, 'UTF-8')) $bad[] = dechex($cp); }
ok(!$bad, 'penumbraUtf8Chr = mb_chr across the BMP', array_slice($bad, 0, 5));

echo "=== one unit (a literal's text, a bind value) ===\n";
$T = 'penumbraMssqlCp1252Text';
ok($T('Areté Associates') === "Aret\xE9 Associates", "'Areté Associates' goes out as PINS holds it: Aret\\xE9 Associates", hx($T('Areté Associates')));
ok(strlen($T('é')) === 1, "LEN('é') is 1 (was 2)");
$all = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
$want = ''; foreach (array_keys(penumbraCp1252Extras()) as $b) $want .= chr($b);
ok($T($all) === $want, 'the 27 extras (€ ’ – ™ ...) go out as their 1252 bytes', hx($T($all)));
$bad = array();
for ($cp = 0xA0; $cp <= 0xFF; $cp++) { $u = mb_chr($cp, 'UTF-8'); if ($T($u) !== mb_convert_encoding($u, 'Windows-1252', 'UTF-8')) $bad[] = dechex($cp); }
foreach (penumbraCp1252Extras() as $b => $cp) { $u = mb_chr($cp, 'UTF-8'); if ($T($u) !== chr($b) || $T($u) !== mb_convert_encoding($u, 'Windows-1252', 'UTF-8')) $bad[] = dechex($cp); }
ok(!$bad, 'each character: the byte mbstring\'s Windows-1252 gives it', $bad);
foreach (array('丁' => 'CJK', 'Ω' => 'Greek', '✓' => 'check mark', "\u{1F600}" => 'emoji', 'Ł' => 'Polish L', "\u{02BC}" => 'U+02BC (SQL Server best-fits it to \')',
               "\u{FF07}" => 'U+FF07 (best-fits to \')', 'é丁' => 'é beside 丁', "it\u{02BC}s é" => 'é beside U+02BC') as $s => $what) {
    ok($T($s) === $s, "outside 1252: the whole unit goes as before - $what");
}
ok($T("Aret\xE9") === "Aret\xE9" && $T("\xC3") === "\xC3", 'text that is not UTF-8 (single-byte already) goes as it is');
ok($T('plain ASCII') === 'plain ASCII' && $T('') === '', 'ASCII and empty: the same string');
ok($T(5) === 5 && $T(null) === null && $T(1.5) === 1.5 && $T(true) === true, 'non-strings come back untouched');
// random units against an oracle written another way (per character, by code point)
function oracle_text($s) {
    if (!preg_match('/[\x80-\xFF]/', $s) || !mb_check_encoding($s, 'UTF-8')) return $s;
    $x = array_flip(penumbraCp1252Extras());
    $o = '';
    foreach (mb_str_split($s, 1, 'UTF-8') as $ch) {
        $cp = mb_ord($ch, 'UTF-8');
        if ($cp <= 0xFF) $o .= chr($cp); elseif (isset($x[$cp])) $o .= chr($x[$cp]); else return $s;
    }
    return $o;
}
mt_srand(20261205);
$POOL = array('a', 'Z', '0', ' ', "'", '"', '[', ']', '-', '/', '*', "\n", 'é', 'ü', 'ñ', 'Ç', "\u{00A0}", 'ÿ', '’', '–', '€', '™', 'Ÿ',
              "\u{0081}", "\u{0092}", '丁', 'Ω', "\u{1F600}", "\u{02BC}", 'Ł', "\xE9", "\x92");
$bad = 0; $first = null;
for ($k = 0; $k < 4000; $k++) {
    $s = ''; $n = mt_rand(0, 12);
    for ($j = 0; $j < $n; $j++) $s .= $POOL[mt_rand(0, count($POOL) - 1)];
    if ($T($s) !== oracle_text($s)) { $bad++; if ($first === null) $first = hx($s); }
}
ok($bad === 0, '4,000 random units: same as a per-code-point oracle', $first);

echo "=== the lexer: only literals change ===\n";
$S = 'penumbraMssqlCp1252Sql';
$cases = array(
    array("SELECT * FROM Sponsors WHERE Sponsor_Name = 'Areté Associates'", "SELECT * FROM Sponsors WHERE Sponsor_Name = 'Aret\xE9 Associates'", 'a literal'),
    array("SELECT N'é'", "SELECT N'\xE9'", "N'...' the same way (it could not help: the bytes were split before SQL Server saw them)"),
    array("SELECT 'it''s é'", "SELECT 'it''s \xE9'", "'' inside a literal"),
    array("SELECT '''é'''", "SELECT '''\xE9'''", "'' at both ends of the text"),
    array("SELECT [Año] FROM t", "SELECT [Año] FROM t", '[identifier] keeps its bytes'),
    array('SELECT "Año" FROM t', 'SELECT "Año" FROM t', '"identifier" keeps its bytes'),
    array("SELECT 1 AS 'Año'", "SELECT 1 AS 'A\xF1o'", "AS 'alias' is a literal: converted (fetch reads the name back)"),
    array("-- é\nSELECT 'é'", "-- é\nSELECT '\xE9'", 'a -- comment keeps its bytes; the literal after it converts'),
    array("SELECT 1 -- 'é'", "SELECT 1 -- 'é'", 'a quote inside a -- comment opens nothing'),
    array("-- x\r'é'", "-- x\r'\xE9'", 'a -- comment ends at a bare CR'),
    array("/* é /* 'é' */ 'é' */ SELECT 'é'", "/* é /* 'é' */ 'é' */ SELECT '\xE9'", 'block comments nest (T-SQL)'),
    array("SELECT 'é", "SELECT 'é", 'an unclosed literal: the rest as it is (fails as before)'),
    array("SELECT 'é', 'ü", "SELECT '\xE9', 'ü", 'a closed literal converts, the unclosed one after it does not'),
    array("SELECT [a]]'é] , 'é'", "SELECT [a]]'é] , '\xE9'", ']] inside brackets; a quote in brackets opens nothing'),
    array("SELECT \"a\"\"'é\", 'é'", "SELECT \"a\"\"'é\", '\xE9'", '"" inside a quoted identifier'),
    array("SELECT '丁', 'é'", "SELECT '丁', '\xE9'", 'a unit is ONE literal: 丁 in one does not hold back the next'),
    array("SELECT '丁é'", "SELECT '丁é'", 'a literal with a character 1252 lacks goes as before'),
    array("SELECT 1-'é', 4/2, 'é'", "SELECT 1-'\xE9', 4/2, '\xE9'", 'a minus and a slash are not comments'),
    array("SELECT * FROM t WHERE a = :p1 AND b = ? AND c = 'é:p2?'", "SELECT * FROM t WHERE a = :p1 AND b = ? AND c = '\xE9:p2?'", 'parameter markers in place'),
    array("SELECT 'é' /* unclosed 'é'", "SELECT '\xE9' /* unclosed 'é'", 'an unclosed block comment after a literal'),
    array("SELECT [é", "SELECT [é", 'an unclosed bracket'),
    array("SELECT ''", "SELECT ''", 'an empty literal'),
    array("SELECT 'FY25 – FY26 ’ €'", "SELECT 'FY25 \x96 FY26 \x92 \x80'", 'en dash, right quote, euro sign'),
);
foreach ($cases as $c) { $got = $S($c[0]); ok($got === $c[1], $c[2], hx($got)); }
$ascii = "SELECT a.[x], \"y\", 'it''s' /* c */ -- d\nFROM t WHERE z = :p1";
ok($S($ascii) === $ascii, 'all ASCII: the very same statement');
$noLit = "SELECT [Año], \"Ñame\" FROM t -- é\n/* ü */";
ok($S($noLit) === $noLit, 'non-ASCII only in identifiers and comments: the same statement');
ok($S(null) === null && $S(12) === 12, 'non-strings untouched');

// fuzz against an oracle that lexes char by char (a different shape from the strcspn scanner)
function oracle_sql($sql) {
    $n = strlen($sql); $out = ''; $i = 0;
    while ($i < $n) {
        $two = substr($sql, $i, 2);
        if ($two === '--') { $e = $i + 2; while ($e < $n && $sql[$e] !== "\n" && $sql[$e] !== "\r") $e++; $out .= substr($sql, $i, $e - $i); $i = $e; continue; }
        if ($two === '/*') {
            $d = 0; $e = $i;
            while ($e < $n) { $t = substr($sql, $e, 2); if ($t === '/*') { $d++; $e += 2; } elseif ($t === '*/') { $d--; $e += 2; if ($d === 0) break; } else $e++; }
            $out .= substr($sql, $i, $e - $i); $i = $e; continue;
        }
        $c = $sql[$i];
        if ($c === "'" || $c === '"' || $c === '[') {
            $close = ($c === '[') ? ']' : $c; $e = $i + 1; $body = ''; $closed = false;
            while ($e < $n) {
                if ($sql[$e] === $close) { if ($e + 1 < $n && $sql[$e + 1] === $close) { $body .= $close . $close; $e += 2; continue; } $closed = true; break; }
                $body .= $sql[$e]; $e++;
            }
            if (!$closed) return $out . substr($sql, $i);
            $out .= $c . ($c === "'" ? oracle_text($body) : $body) . $close; $i = $e + 1; continue;
        }
        $out .= $c; $i++;
    }
    return $out;
}
$FRAG = array('SELECT ', 'x', ' ', ',', '=', '-', '/', '*', '--', '/*', '*/', "\n", "\r", "'", "''", '"', '[', ']', ']]', ':p1', '?', 'N',
              'é', 'ü', '’', '–', '€', "\u{0092}", '丁', 'Ω', "\u{1F600}", "\u{02BC}", "\xE9", "\x92", ' AS ', '(', ')');
$bad = 0; $skel = 0; $first = null;
for ($k = 0; $k < 20000; $k++) {
    $s = ''; $n = mt_rand(1, 40);
    for ($j = 0; $j < $n; $j++) $s .= $FRAG[mt_rand(0, count($FRAG) - 1)];
    $got = $S($s);
    if ($got !== oracle_sql($s)) { $bad++; if ($first === null) $first = hx($s); }
    if (preg_replace('/[\x80-\xFF]/', '', $got) !== preg_replace('/[\x80-\xFF]/', '', $s)) $skel++;
}
ok($bad === 0, '20,000 random statements: same as the char-by-char oracle', $first);
ok($skel === 0, '20,000 random statements: the ASCII skeleton (quotes, brackets, comment marks, markers) never changes', $skel);

echo "=== reading back ===\n";
$B = 'penumbraMssqlUtf8Back';
ok($B("A\xF1o") === 'Año', 'a stray byte reads as 1252');
ok($B('Año') === 'Año', 'valid UTF-8 kept');
ok($B("Año \xF1 \x92 \x80") === 'Año ñ ’ €', 'valid UTF-8 and stray bytes side by side');
ok($B("\xF0\x9F\x98\x80 \xE9") === "\u{1F600} é", 'a four-byte character kept');
ok($B("\xC0\x80") === "À€" && $B("\xED\xA0\x80") === "í\u{00A0}€", 'overlong and surrogate forms: byte by byte');
$okAll = true;
for ($k = 0; $k < 3000; $k++) { $s = ''; $n = mt_rand(0, 16); for ($j = 0; $j < $n; $j++) $s .= chr(mt_rand(0, 255)); if (preg_match('//u', $B($s)) !== 1) { $okAll = false; break; } }
ok($okAll, '3,000 random byte strings: always valid UTF-8 after');
$okAll = true;
for ($k = 0; $k < 3000; $k++) { $s = ''; $n = mt_rand(1, 10); for ($j = 0; $j < $n; $j++) $s .= chr(mt_rand(0x80, 0xFF)) . 'a'; if ($B($s) !== penumbraCp1252ToUtf8($s)) { $okAll = false; break; } }
ok($okAll, 'stray bytes alone read exactly as the whole-value 1252 reading');
ok(penumbraCp1252ToUtf8("Aret\xE9 \x92\x96\x80") === 'Areté ’–€', 'whole-value reading: 0xE9 é, 0x92 ’, 0x96 –, 0x80 €');

echo "=== binds, names ===\n";
$I = 'penumbraMssqlCp1252IsText';
ok($I(PDO::PARAM_STR) && $I(PDO::PARAM_STR | PDO::PARAM_STR_NATL) && $I(PDO::PARAM_STR | PDO::PARAM_STR_CHAR), 'PARAM_STR, with or without NATL / CHAR, carries text');
ok(!$I(PDO::PARAM_INT) && !$I(PDO::PARAM_LOB) && !$I(PDO::PARAM_NULL) && !$I(PDO::PARAM_BOOL) && !$I(PDO::PARAM_STR | PDO::PARAM_INPUT_OUTPUT),
    'INT, LOB, NULL, BOOL and INPUT_OUTPUT do not');
ok(penumbraMssqlNameMap(array('A', 'B', 0)) === false, 'names all UTF-8: no map (rows go through untouched)');
ok(penumbraMssqlNameMap(array('A', "A\xF1o", 0)) === array("A\xF1o" => 'Año'), 'a name in 1252 maps to its UTF-8');
ok(penumbraMssqlRekey(array('x' => 1, "A\xF1o" => 2, 0 => 3), array("A\xF1o" => 'Año')) === array('x' => 1, 'Año' => 2, 0 => 3), 'rekey keeps order and number keys');

echo "=== cost ===\n";
$big = str_repeat("SELECT a, b, c FROM t WHERE x = 'abc' AND y = 12\n", 4000);
$t0 = hrtime(true); for ($k = 0; $k < 50; $k++) $r = $S($big); $ms = (hrtime(true) - $t0) / 50 / 1e6;
ok($r === $big && $ms < 5, sprintf('a %d KB all-ASCII statement: the same string, %.3f ms', strlen($big) / 1024, $ms));
$big2 = str_repeat("SELECT 'Areté', [Año], 'x''y', \"z\" -- é\n", 5000);
$t0 = hrtime(true); for ($k = 0; $k < 10; $k++) $r = $S($big2); $ms = (hrtime(true) - $t0) / 10 / 1e6;
ok($r === oracle_sql($big2) && $ms < 150, sprintf('a %d KB statement with 10,000 literals: %.1f ms', strlen($big2) / 1024, $ms));
done();
