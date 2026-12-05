<?php
// penumbraImportTagSpans / penumbraImportTagNames (stage db_connection.php): the one reader of import tags.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}db_connection.php + {$STAGE}shared_logic.php\n";
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames'));
pnb_lift_load($STAGE . 'shared_logic.php', array('extractSubqueryTags', 'penumbraTagCloseAt', 'penumbraSubqueryTagFields', 'penumbraFindSubqueryTags'));

$N = function ($sql) { return penumbraImportTagNames($sql); };
ok($N("SELECT * FROM [IMPORT; name=X] x") === array('X'), 'plain tag', $N("SELECT * FROM [IMPORT; name=X] x"));
ok($N("SELECT * FROM [IMPORT; name=x;] x") === array('X'), 'name=x; reads X (the old regexes read "X;")', $N("SELECT * FROM [IMPORT; name=x;] x"));
ok($N("SELECT * FROM [ import ; NAME = budget ] b JOIN [IMPORT;name=BUDGET] c ON 1=1") === array('BUDGET'), 'case, spacing, each name once');
ok($N("SELECT 1 FROM dual\n-- LEFT JOIN [IMPORT; name=OLD_LIST] o ON 1=1\n") === array(), '-- comment: not read');
ok($N("SELECT 1 FROM dual /* [IMPORT; name=OLD] */") === array(), 'block comment: not read');
ok($N("SELECT '[IMPORT; name=LIT]' FROM dual") === array(), "'...' literal: not read");
ok($N("SELECT 'it''s [IMPORT; name=LIT2]' FROM dual") === array(), "'...' literal with '' inside: not read");
ok($N("SELECT q'[ it's [IMPORT; name=Q] ]' FROM dual") === array(), "q'[...]' literal: not read");
ok($N("SELECT nq'{ it's [IMPORT; name=NQ] }' FROM dual") === array(), "nq'{...}' literal: not read");
ok($N("SELECT \"[IMPORT; name=ID]\" FROM dual") === array(), '"..." identifier: not read');
$s = "SELECT i.NAME\nFROM [IMPORT; name=LIST] i  -- the PI's list\nJOIN [IMPORT; name=MORE] m ON 1=1 WHERE x = 'Name Change'";
ok($N($s) === array('LIST', 'MORE'), "an apostrophe in a comment does not flip the scan", $N($s));
$s = "SELECT * FROM t WHERE d = [PROMPT; label=PI's dept; name=d] AND EXISTS (SELECT 1 FROM [IMPORT; name=A] a)";
ok($N($s) === array('A'), "a quote inside a [PROMPT] tag does not flip the scan", $N($s));
$s = "SELECT [PI's Name] FROM [IMPORT; name=B] b";
ok($N($s) === array('B'), "a quote inside a T-SQL [identifier] does not flip the scan", $N($s));
$s = "SELECT * FROM t WHERE id IN [SUBQUERY; db=fin; query=SELECT x FROM [IMPORT; name=IN_SUB] WHERE y = 'it''s']";
ok($N($s) === array(), "an [IMPORT] inside a [SUBQUERY] query is not the outer SQL's", $N($s));
ok($N("SELECT * FROM [IMPORT; name=UNCLOSED") === array(), 'an unclosed tag is not a tag');
ok($N("-- [IMPORT; name=A\nSELECT * FROM [IMPORT; name=B] b") === array('B'), 'an unclosed tag in a comment, a live tag after it');
ok($N("SELECT * FROM [IMPORT; name=2024] y") === array('2024') && is_string($N("SELECT * FROM [IMPORT; name=2024] y")[0]), 'a numeric name stays a string');
ok($N('') === array() && $N(null) === array() && $N("SELECT 1 FROM dual") === array(), 'no SQL / no tag');
ok($N("SELECT * FROM [IMPORT; name=] x") === array(), 'an empty name is no name');
ok($N("SELECT a - b, c/d FROM [IMPORT; name=MATH] m") === array('MATH'), 'a lone - or / is SQL');
$s = "SELECT * FROM [IMPORT; name=A] a -- tail comment with no newline";
ok($N($s) === array('A'), 'a trailing comment with no newline');
$s = "SELECT 'unterminated FROM [IMPORT; name=A] a";
ok($N($s) === array(), 'an unterminated literal runs to the end (invalid SQL: nothing read)');

// The live spans sit exactly where extractSubqueryTags (the resolver's own extractor) finds those tags, with the same text
$s = "WITH a AS (SELECT * FROM [IMPORT; name=ONE])\n-- x [IMPORT; name=DEAD]\nSELECT * FROM a JOIN [ IMPORT ; name = TWO ; ] b ON 1=1 WHERE 'x' <> '[IMPORT; name=LIT]'";
$sp = penumbraImportTagSpans($s);
$ex = extractSubqueryTags($s, 'IMPORT');
$exAt = array(); foreach ($ex as $t) $exAt[$t['offset']] = $t;
$same = count($sp) === 2;
foreach ($sp as $t) {
    $same = $same && isset($exAt[$t['offset']]) && $exAt[$t['offset']]['full_tag'] === $t['full_tag']
        && strtoupper(trim($exAt[$t['offset']]['params']['name'])) === $t['name'];
}
ok($same && count($ex) === 4, 'spans = the extractor\'s live tags (offset, text, name); the extractor also finds the 2 dead ones', array(count($sp), count($ex)));

// Same scan as penumbraFindSubqueryTags: a [SUBQUERY] after the same tricky text is live for it, an [IMPORT] for us
$s = "SELECT 1 FROM dual -- it's\nWHERE a IN [SUBQUERY; db=fin; query=SELECT 1 FROM dual] AND b IN (SELECT c FROM [IMPORT; name=Z] z) AND q'{x'y}' = 'q'";
ok(count(penumbraFindSubqueryTags($s)) === 1 && $N($s) === array('Z'), 'agrees with penumbraFindSubqueryTags on the same text');

// Performance: a 2 MB statement (e.g. inlined subquery data) scans fast
$big = "SELECT * FROM [IMPORT; name=BIG] b WHERE x IN (" . str_repeat("'a''b -- c', ", 150000) . "'z') -- [IMPORT; name=NOPE]";
$t0 = microtime(true); $r = $N($big); $ms = (microtime(true) - $t0) * 1000;
ok($r === array('BIG') && $ms < 1500, sprintf('2 MB statement: %.0f ms', $ms), $r);
done();
