<?php
/**
 * t_dash.php <app dir> - integrations-1 + x-1, the server's half: penumbra_route_dash_search on the fragments a
 * dashboard sends, and the rows the search engine then gives. Prints ok / BUG lines, last line TOTAL pass=N fail=M.
 */
error_reporting(E_ALL); ini_set('display_errors', '1');
$APP = isset($argv[1]) ? rtrim($argv[1], "/\\") : '';
if (!is_file($APP . '/penumbra_search.php')) { fwrite(STDERR, "usage: php t_dash.php <app dir>\n"); exit(2); }
require_once $APP . '/penumbra_search.php';
if (is_file($APP . '/journal_export.php')) { require_once $APP . '/journal_export.php'; }   // journalUnreadCols
$pass = 0; $fail = 0;
function rec($id, $ok, $detail = '') {
    global $pass, $fail;
    if ($ok) { $pass++; echo "ok   $id\n"; } else { $fail++; echo "BUG  $id   $detail\n"; }
}
$rows = array(
    array('ID' => '1', 'DEPT' => '5', 'AWARD_DATE' => '2025-08-01', 'NEXT STEP' => 'waiting', 'DUE DATE' => '2026-12-05', 'STATUS' => 'Done', 'CO-PI' => 'Ada'),
    array('ID' => '2', 'DEPT' => '5', 'AWARD_DATE' => '2024-08-01', 'NEXT STEP' => 'filed', 'DUE DATE' => '2026-11-05', 'STATUS' => 'Open', 'CO-PI' => 'Bob'),
    array('ID' => '3', 'DEPT' => '6', 'AWARD_DATE' => '2025-09-01', 'NEXT STEP' => 'waiting', 'DUE DATE' => '', 'STATUS' => 'Done', 'CO-PI' => 'Cy'),
    array('ID' => '4', 'DEPT' => '7', 'AWARD_DATE' => '2023-09-01', 'NEXT STEP' => 'review', 'DUE DATE' => '2026-12-09', 'STATUS' => 'Open', 'CO-PI' => 'Ada'));
$plain = array(array('ID' => '1', 'DEPT' => '5'), array('ID' => '2', 'DEPT' => '6'));   // a report with none of those columns
$nested = array(array('ID' => '1', 'DEPT' => '5', 'SPONSORS' => '@@JSON[{"NAME":"NIH","AMT":"5"}]'), array('ID' => '2', 'DEPT' => '6', 'SPONSORS' => '@@JSON[{"NAME":"NSF","AMT":"7"}]'));
$colon = array(array('ID' => '1', 'TIME:HOUR' => '9'), array('ID' => '2', 'TIME:HOUR' => '10'));   // a column whose own name holds a colon
/** array(rows shown, skipped, applied, the search text) for a fragment list */
$go = function ($data, $f, $extra = array()) {
    $r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => $f)), array_merge(penumbra_search_known_columns($data), $extra));
    $got = $r['text'] === '' ? $data : php_apply_search_filter($data, 'standard', $r['text']);
    return array(implode(',', array_map(function ($x) { return $x['ID']; }, array_values($got))), implode('|', $r['skipped']), implode('|', $r['applied']), $r['text']);
};
$say = function ($g) { return 'rows [' . $g[0] . '] skipped [' . $g[1] . '] applied [' . $g[2] . '] text ' . $g[3]; };
$dash = array('', '(DEPT = 5 or DEPT = 6)');

// ---- a tile's own filter (marked: the third element) always stays
$g = $go($rows, array(array('', '(Next step = waiting)', 1), $dash));               rec('I1-ownBareName', $g[0] === '1,3' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(Next step = waiting or Next step = review)', 1), array('DEPT', 'DEPT = 5'))); rec('I1-ownGroupOfNames', $g[0] === '1' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(AWARD_DATE:fy = FY26)', 1), $dash));              rec('I1-ownPeriod', $g[0] === '1,3' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(STATUS = Done)', 1), $dash));                     rec('I1-ownOneWord', $g[0] === '1,3' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(COLLEGE = Eng)', 1), $dash));                     rec('I1-ownMissingNeverAll', $g[0] === '' && $g[1] === '', $say($g));   // no such column: no rows, never every row
$g = $go($plain, array(array('', '(COLLEGE = Eng or COLLEGE = Sci)', 1), array('DEPT', 'DEPT = 5'))); rec('I1-ownMissingGroupNeverAll', $g[0] === '' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(Notes > 0)', 1), $dash));                         rec('I1-ownNotesKept', $g[3] === '(Notes > 0) and (DEPT = 5 or DEPT = 6)' && $g[1] === '', $say($g));   // Notes is no column of the rows, the engine's own hook reads it
$g = $go($rows, array(array('', "('DUE DATE' != '' )", 1), $dash));                 rec('I1-ownEmptyText', $g[0] === '1,2' && $g[1] === '', $say($g));   // as the page writes one that ends in ''
// ...and gives the rows it gives alone (index.php hands both searches the same reading of the notes)
if (function_exists('journalExportNotesSearchValues')) {
    $res = array('colNames' => array(), 'colMeta' => array(), 'keyUpper' => array('ID'), 'stateMap' => array(), 'whoMeta' => array(), 'whoNames' => array(), 'whoMap' => array(), 'aliasMap' => array(), 'fieldNames' => array(), 'fieldOpts' => array(), 'notesName' => null, 'notesSearch' => 'NOTES', 'notesMap' => array('1' => 'Called', '3' => 'Sent'), 'notesCount' => array('1' => 2, '3' => 1));
    $ids = function ($d) { return implode(',', array_map(function ($x) { return $x['ID']; }, array_values($d))); };
    $r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => array(array('', '(Notes > 0)', 1), array('', '(DEPT = 5 or DEPT = 7)')))), penumbra_search_known_columns($rows));
    $alone = $ids(php_apply_search_filter($rows, 'standard', 'Notes > 0', null, $res)); $both = $ids(php_apply_search_filter($rows, 'standard', $r['text'], null, $res));
    rec('I1-ownNotesRows', $alone === '1,3' && $both === '1', 'alone [' . $alone . '] with the typed or [' . $both . '] skipped ' . implode(',', $r['skipped']));
}
// ---- ...and from a dashboard page opened before the change (no mark): the names are read right
$g = $go($rows, array(array('', '(Next step = waiting)'), $dash));                  rec('I1-oldPageBareName', $g[0] === '1,3' && $g[1] === '', $say($g));
$g = $go($rows, array(array('', '(Next step = waiting or Next step = review)'), array('DEPT', 'DEPT = 5'))); rec('I1-oldPageGroup', $g[0] === '1' && $g[1] === '', $say($g));

// ---- a typed group: every column it compares is the report's
foreach (array(
    'BareNames' => array('(Next step = waiting or DEPT = 7)', '1,3,4'),
    'Period' => array('(AWARD_DATE:fy = FY26 or DEPT = 7)', '1,3,4'),
    'BracedPeriod' => array("({DUE DATE:ym} = 'Dec 2026' or DEPT = 6)", '1,3,4'),
    'Punctuation' => array('(CO-PI = Ada or DEPT = 6)', '1,3,4'),
    'Braces' => array('({NEXT STEP} = waiting or DEPT = 7)', '1,3,4'),
    'Quotes' => array("('Next step' = waiting or DEPT = 7)", '1,3,4'),
    'WordOperator' => array('(Next step eq waiting or DEPT = 7)', '1,3,4'),
    'RowNumber' => array('(# <= 1 or DEPT = 7)', '1,4'),
    'NumberLeft' => array('(1 = 1 or DEPT = 7)', '1,2,3,4'),
    'SameText' => array('(jsmith = jsmith or DEPT = 7)', '1,2,3,4'),
    'TodayLeft' => array('(TODAY-30 < 2020-01-01 or DEPT = 7)', '4'),
    'DateLeft' => array('(05-JAN-26 > 2025-01-01 or DEPT = 7)', '1,2,3,4'),
    'ValueWithEquals' => array('(STATUS = "x?id=5" or DEPT = 7)', '4'),
    'PatternWithEquals' => array('(STATUS = /a=b/ or DEPT = 7)', '4'),
) as $n => $c) { $g = $go($rows, array(array('', $c[0]))); rec('I1-group' . $n, $g[0] === $c[1] && $g[1] === '' && $g[3] === $c[0], $say($g)); }
// a file tile's column list has no # (manage_dashboard.php): a group on the row number stays
$r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => array(array('', '({#} <= 1 or DEPT = 7)'), array('', '(# <= 1 or DEPT = 7)')))), array('ID', 'DEPT'));
rec('I1-groupRowNumberFile', $r['skipped'] === array() && $r['text'] === '({#} <= 1 or DEPT = 7) and (# <= 1 or DEPT = 7)', json_encode($r));
// a "(" and a quote inside the name itself. The space this patch puts after a "(" went into such a name too, and the report that has the
// column left the group out; patch_late2.py has the parser part the two, outside names and quoted text, and takes that line out: asked
// of a build where it is gone (S2\wb, the whole build)
if (strpos((string)file_get_contents($APP . '/penumbra_search.php'), "'( ', penumbraCanonicalBraceTokens(") === false) {
    $odd = array(array('ID' => '1', "RATE ('24)" => '5', 'RATE ("25)' => '1'), array('ID' => '2', "RATE ('24)" => '7', 'RATE ("25)' => '2'));
    foreach (array('Braces' => "({RATE ('24)} > 6 or ID = 9)", 'Double' => '("RATE (\'24)" > 6 or ID = 9)', 'Single' => "(ID = 9 or ('RATE (\"25)' > 1))") as $n => $c) {
        $g = $go($odd, array(array('', $c))); rec('I1-oddName' . $n, $g[0] === '2' && $g[1] === '' && $g[3] === $c, $say($g));
    }
    $g = $go($plain, array(array('', "({RATE ('24)} > 6 or DEPT = 5)"), array('DEPT', 'DEPT = 5'))); rec('I1-oddNameMissing', $g[0] === '1' && $g[1] === "RATE ('24)", $say($g));
}
$g = $go($nested, array(array('', '(NAME = NIH or DEPT = 7)')));                    rec('I1-groupNestedKey', $g[0] === '1' && $g[1] === '', $say($g));
$g = $go($nested, array(array('', '(SPONSORS.NAME = NIH or DEPT = 7)')));           rec('I1-missingNestedPath', $g[1] === 'SPONSORS.NAME', $say($g));   // the search has no PARENT.KEY

// ---- a typed group that names a column the report lacks: left out, the name said (whole, without its period)
foreach (array(
    'Bare' => array('(COLLEGE = Eng or DEPT = 5)', 'COLLEGE'),
    'Several' => array('(COLLEGE = Eng or UNIT = 5 or COLLEGE = Sci)', 'COLLEGE|UNIT'),
    'Period' => array('(AWARD_DATE:fy = FY26 or DEPT = 5)', 'AWARD_DATE'),
    'BracedPeriod' => array("({DUE DATE:ym} = 'Dec 2026' or DEPT = 5)", 'DUE DATE'),
    'Braces' => array('({NEXT STEP} = waiting or DEPT = 5)', 'NEXT STEP'),
    'Quotes' => array("('NEXT STEP' = /^(?:waiting)$/ or DEPT = 5)", 'NEXT STEP'),
    'Punctuation' => array('(CO-PI = Ada or DEPT = 5)', 'CO-PI'),
    'Path' => array('(AWARD.AMT > 5 or DEPT = 5)', 'AWARD.AMT'),
    'WordOperator' => array('(COLLEGE eq Eng or DEPT = 5)', 'COLLEGE'),
) as $n => $c) { $g = $go($plain, array(array('', $c[0]), array('DEPT', 'DEPT = 5'))); rec('I1-missing' . $n, $g[0] === '1' && $g[1] === $c[1], $say($g)); }
// a toggle this run could not read (the report has it, the rows do not): a typed group is left out and named, as a condition by
// itself is; the tile's own filter stays and matches no row
if (function_exists('journalUnreadCols')) {
    journalUnreadCols(array('SENT' => true));
    $g = $go($plain, array(array('SENT', 'Sent = yes'), array('DEPT', 'DEPT = 5'))); rec('I1-unreadAlone', $g[0] === '1' && $g[1] === 'SENT', $say($g));
    $g = $go($plain, array(array('', '(Sent = yes or DEPT = 5)')));                 rec('I1-unreadGroup', $g[0] === '1,2' && $g[1] === 'SENT', $say($g));
    $g = $go($plain, array(array('', '(Sent != yes)', 1), $dash));                  rec('I1-unreadOwn', $g[0] === '' && $g[1] === '', $say($g));
    journalUnreadCols(array());
} else { rec('I1-unread', false, 'no journal_export.php'); }
// a text in double quotes on the left may be a value (a me() word goes in so): the search reads it, as before
$g = $go($plain, array(array('', '("Sponsored Programs and Compliance" = "Chemistry" or DEPT = 5)')));  rec('I1-valueInQuotesStays', $g[0] === '1' && $g[1] === '', $say($g));

// ---- a fragment by a period, a range or a list mark (x-1)
$g = $go($rows, array(array('DUE DATE:YM', "{DUE DATE:ym} = 'Dec 2026'")));         rec('X1-braced', $g[0] === '1,4' && $g[1] === '' && $g[2] === 'DUE DATE', $say($g));
$g = $go($rows, array(array('AWARD_DATE:FY', 'AWARD_DATE:fy = FY26')));             rec('X1-bare', $g[0] === '1,3' && $g[1] === '' && $g[2] === 'AWARD_DATE', $say($g));
$g = $go($rows, array(array('DEPT:BINS5_7', '{DEPT:bins5_7} != empty')));           rec('X1-range', $g[1] === '' && $g[2] === 'DEPT', $say($g));
$g = $go($plain, array(array('AWARD_DATE:FY', 'AWARD_DATE:fy = FY26'), array('DEPT', 'DEPT = 5'))); rec('X1-missing', $g[0] === '1' && $g[1] === 'AWARD_DATE', $say($g));
$g = $go($colon, array(array('TIME:HOUR', '{TIME:HOUR} = 9')));                     rec('X1-columnWithColon', $g[0] === '1' && $g[1] === '' && $g[2] === 'TIME:HOUR', $say($g));
$g = $go($plain, array(array('STATUS:NEW', '{STATUS:NEW} = 9')));                   rec('X1-notASuffix', $g[1] === 'STATUS:NEW', $say($g));   // no period: the whole is the name
$all = array('year', 'fy', 'yq', 'fyq', 'ym', 'quarter', 'fquarter', 'month', 'monthnum', 'dow', 'hour', 'bin', 'binlog', 'bin500', 'bins10_20', 'copies', 'dsemi', 'dpipe', 'dcomma', 'dtab', 'dnl', 'dspace');
$bad = array();
foreach ($all as $sx) { $g = $go($rows, array(array('STATUS:' . strtoupper($sx), '{STATUS:' . $sx . '} != empty'))); if ($g[1] !== '') $bad[] = $sx; }
rec('X1-everySuffix', !$bad, 'skipped: ' . implode(',', $bad));

echo "TOTAL pass=$pass fail=$fail\n";
exit($fail ? 1 : 0);
