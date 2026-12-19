<?php
// filetile: the pure rules of file tiles in manage_dashboard.php, lifted by name and run with stand-ins.
//   php -n srv_check.php <manage_dashboard.php> <penumbra_search.php>
$src = file_get_contents($argv[1]);
require_once $argv[2];
function lift($src, $name) {
    $a = strpos($src, 'function ' . $name . '(');
    if ($a === false) { fwrite(STDERR, "FAIL srv: no function $name\n"); exit(1); }
    $i = strpos($src, '{', $a); $d = 0; $n = strlen($src);
    for ($j = $i; $j < $n; $j++) {
        $c = $src[$j];
        if ($c === "'" || $c === '"') { for ($j++; $j < $n && $src[$j] !== $c; $j++) { if ($src[$j] === '\\') $j++; } continue; }
        if ($c === '/' && $src[$j + 1] === '/') { $j = strpos($src, "\n", $j); continue; }
        if ($c === '{') $d++;
        if ($c === '}' && --$d === 0) return substr($src, $a, $j - $a + 1);
    }
    exit(1);
}
function penumbraImportGrantScope($g) { return isset($g['imports']) ? $g['imports'] : null; }
function penumbraImportGrantCovers($g, $id) { $s = penumbraImportGrantScope($g); return $s === '*' || (is_array($s) && in_array((int)$id, $s, true)); }
foreach (array('dashFileIds', 'dashFileMay', 'dashFileRefused', 'dashFileRefusedSays', 'dashFileAnswer', 'dashFileTotalsLabel', 'dashFileRestoreRefused', 'dashFileRestoreSays') as $fn) {
    eval(str_replace("require_once __DIR__ . '/penumbra_search.php';", '', lift($src, $fn)));
}
$bad = 0; $n = 0;
function ok($name, $cond, $got = null) { global $bad, $n; $n++; if (!$cond) $bad++; fwrite(STDERR, ($cond ? 'PASS ' : 'FAIL ') . 'srv: ' . $name . ($cond ? '' : ' -- ' . json_encode($got)) . "\n"); }

// ---- which files a layout names
$st = array('tiles' => array(
    array('id' => 'a', 'type' => 'stat', 'source' => 'file', 'file' => 7, 'label' => 'Budget'),
    array('id' => 'b', 'type' => 'table', 'source' => 'FILE', 'file' => '7'),
    array('id' => 'c', 'type' => 'chart', 'source' => 'file', 'file' => '12'),
    array('id' => 'd', 'type' => 'stat', 'source' => 'live', 'report' => 'x', 'file' => 99),
    array('id' => 'e', 'type' => 'stat', 'source' => 'file', 'file' => '5 OR 1=1'),
    'junk'));
ok('the files a layout names, once each', dashFileIds($st) === array(7, 12, 0), dashFileIds($st));
ok('a tile on a report names none, whatever its file key says', !in_array(99, dashFileIds($st), true));
ok('nothing that is not a whole number is an ID', dashFileIds(array('tiles' => array(array('source' => 'file', 'file' => '7.5'), array('source' => 'file', 'file' => array(7)), array('source' => 'file')))) === array(0));
ok('no layout, no files', dashFileIds(null) === array() && dashFileIds(array('tiles' => 'x')) === array());

// ---- who may open an import themselves
$imp = array('ID' => 7, 'USER_ID' => ' Owner1 ');
ok('an administrator may', dashFileMay(null, true, 'adm', array()) === true);
ok('its owner may, letter case and padding aside', dashFileMay($imp, false, 'owner1', array()) === true);
ok('a stranger may not', dashFileMay($imp, false, 'other', array()) === false);
ok('an imports grant on that file lets its holder', dashFileMay($imp, false, 'other', array('imports' => array(7))) === true);
ok('a grant on another file does not', dashFileMay($imp, false, 'other', array('imports' => array(8))) === false);
ok('the whole-connection grant does', dashFileMay($imp, false, 'other', array('imports' => '*')) === true);
ok('a file that is gone is nobody\'s', dashFileMay(null, false, 'owner1', array('imports' => '*')) === false);

// ---- what a save may add
$imports = array(7 => array('ID' => 7, 'USER_ID' => 'owner1'), 12 => array('ID' => 12, 'USER_ID' => 'someone'));
$lay = array('tiles' => array($st['tiles'][0], $st['tiles'][2]));
ok('the owner of both files saves', dashFileRefused($lay, array(), array(7 => $imports[7], 12 => array('ID' => 12, 'USER_ID' => 'owner1')), false, 'owner1', array()) === array());
$r = dashFileRefused($lay, array(), $imports, false, 'owner1', array());
ok('a file the saver cannot open is refused, by its tile', count($r) === 1 && $r[0] === 'a file tile', $r);
ok('...but one the dashboard already had stays', dashFileRefused($lay, array(12), $imports, false, 'owner1', array()) === array());
ok('a file that was deleted is refused when new', dashFileRefused($lay, array(), array(7 => $imports[7]), false, 'owner1', array()) === array('a file tile'));
ok('...and for an administrator too', dashFileRefused($lay, array(), array(7 => $imports[7]), true, 'adm', array()) === array('a file tile'));
ok('an administrator adds anyone\'s file', dashFileRefused($lay, array(), $imports, true, 'adm', array()) === array());
ok('a file tile with no file is refused', dashFileRefused(array('tiles' => array(array('source' => 'file', 'label' => 'Empty'))), array(), array(), true, 'adm', array()) === array('Empty'));
ok('a viewer of a dashboard cannot copy its file tile into their own', dashFileRefused(array('tiles' => array($st['tiles'][0])), array(), $imports, false, 'viewer', array()) === array('Budget'));
ok('a layout without file tiles is never refused', dashFileRefused(array('tiles' => array(array('source' => 'live', 'report' => 'x'))), array(), array(), false, 'x', array()) === array());
ok('the refusal names the tile', strpos(dashFileRefusedSays(array('Budget')), 'The tile Budget reads') !== false && strpos(dashFileRefusedSays(array('A', 'B')), 'The tiles A and B read') !== false);

// ---- the rows a tile gets
$rows = array();
for ($i = 1; $i <= 40; $i++) { $rows[] = array('NAME' => 'n' . $i, 'AMOUNT' => (string)($i * 10), 'COLLEGE' => $i % 2 ? 'Engineering' : 'Arts'); }
$a = dashFileAnswer($rows, '', '', 0);
ok('all rows and the columns, as a report answers', count($a['data']) === 40 && $a['columns'] === array('NAME', 'AMOUNT', 'COLLEGE') && !isset($a['total_rows']) && !isset($a['search_skipped']), array_keys($a));
$a = dashFileAnswer($rows, '', '', 5);
ok('a limit cuts and says how many there are', count($a['data']) === 5 && $a['total_rows'] === 40 && $a['data'][0]['NAME'] === 'n1', $a);
$a = dashFileAnswer($rows, 'COLLEGE = Arts', '', 0);
ok('the tile\'s own filter, by the report search engine', count($a['data']) === 20 && $a['data'][0]['NAME'] === 'n2' && array_keys($a['data']) === range(0, 19), count($a['data']));
$a = dashFileAnswer($rows, 'AMOUNT > 300', '', 3);
ok('filtered before the limit', $a['total_rows'] === 10 && count($a['data']) === 3 && $a['data'][0]['NAME'] === 'n31', $a);
$a = dashFileAnswer($rows, '', json_encode(array('p' => '', 'f' => array(array('COLLEGE', 'COLLEGE = Arts')))), 0);
ok('a dashboard filter on a column the file has', count($a['data']) === 20 && $a['search_skipped'] === array(), $a['search_skipped']);
$a = dashFileAnswer($rows, '', json_encode(array('p' => '', 'f' => array(array('COLLEGE', 'COLLEGE = Arts'), array('SPONSOR', 'SPONSOR = NSF')))), 0);
ok('a condition on a column it lacks is left out and named, not matched against nothing', count($a['data']) === 20 && $a['search_skipped'] === array('SPONSOR'), $a['search_skipped']);
$a = dashFileAnswer($rows, '', json_encode(array('p' => '', 'f' => array(array('SPONSOR', 'SPONSOR = NSF')))), 0);
ok('only such a condition: every row, and the name', count($a['data']) === 40 && $a['search_skipped'] === array('SPONSOR'));
$a = dashFileAnswer($rows, '', json_encode(array('p' => '', 'f' => array(array('', 'COLLEGE = Arts'), array('', 'n1')))), 0);
ok('the tile\'s own filter and a word, together', count($a['data']) > 0 && count($a['data']) < 20, count($a['data']));
$a = dashFileAnswer($rows, 'COLLEGE = Nowhere', '', 0);
ok('a filter that leaves nothing still lists the columns', $a['data'] === array() && $a['columns'] === array('NAME', 'AMOUNT', 'COLLEGE'));
$a = dashFileAnswer($rows, '', 'COLLEGE = Arts', 0);
ok('a dsearch that is not a fragment list is refused', isset($a['error']) && $a['http'] === 400, $a);
$a = dashFileAnswer(array(array('A' => 1), 'x', 5, array('A' => 2)), '', '', 0);
ok('lines that are not rows are left out', count($a['data']) === 2);
$a = dashFileAnswer('nope', '', '', 0);
ok('no rows at all is an empty answer', $a['data'] === array() && $a['columns'] === array());

// ---- a totals line at the end of an uploaded file
ok('a Total line of numbers is one', dashFileTotalsLabel(array('UNIT' => 'Total', 'AMOUNT' => '8200', 'COLLEGE' => '')) === 'Total');
ok('money, commas, brackets and percent count as numbers', dashFileTotalsLabel(array('A' => 'Grand Total', 'B' => '$1,234.50', 'C' => '(250)', 'D' => '12%')) === 'Grand Total');
ok('a row about a thing named Total is not', dashFileTotalsLabel(array('UNIT' => 'Total', 'AMOUNT' => '5', 'COLLEGE' => 'Arts')) === '');
ok('an ordinary row is not', dashFileTotalsLabel(array('UNIT' => 'u1', 'AMOUNT' => '10', 'COLLEGE' => 'Arts')) === '');
ok('a label with no number is not', dashFileTotalsLabel(array('UNIT' => 'Total', 'AMOUNT' => '', 'COLLEGE' => '')) === '');
ok('the upload leaves such a last line out and says so', strpos($src, 'if ($dfLeftOut !== \'\') { array_pop($dfRows); }') !== false && strpos($src, '\'left_out\' => $dfLeftOut') !== false);

// ---- (filetile3) putting back an older version
$old = array('tiles' => array(
    array('id' => 'a', 'source' => 'file', 'file' => 7, 'label' => 'Budget'),
    array('id' => 'b', 'source' => 'file', 'file' => 9, 'label' => 'Payroll'),
    array('id' => 'c', 'source' => 'file', 'file' => 99, 'fileName' => 'GONE'),
    array('id' => 'd', 'source' => 'file', 'file' => 12),
    array('id' => 'e', 'type' => 'stat', 'report' => 'big')));
$imps = array(7 => array('ID' => 7, 'USER_ID' => 'tester'), 9 => array('ID' => 9, 'USER_ID' => 'other'), 12 => array('ID' => 12, 'USER_ID' => 'OTHER2'));
ok('a version bringing back a file the restorer cannot open is refused', dashFileRestoreRefused($old, array(9), $imps, false, 'tester', array()) === array('Payroll'));
ok('...one of their own is not', dashFileRestoreRefused($old, array(7), $imps, false, 'tester', array()) === array());
ok('...nor one a grant covers', dashFileRestoreRefused($old, array(9), $imps, false, 'tester', array('imports' => array(9))) === array());
ok('...nor anything for an administrator', dashFileRestoreRefused($old, array(7, 9, 12), $imps, true, 'tester', array()) === array());
ok('a file deleted since does not hold a restore up', dashFileRestoreRefused($old, array(99), $imps, false, 'tester', array()) === array());
ok('a file the dashboard still reads is not looked at', dashFileRestoreRefused($old, array(), $imps, false, 'tester', array()) === array());
ok('a tile with no label is named by its file, or plainly', dashFileRestoreRefused($old, array(9, 12, 99), $imps, false, 'tester', array()) === array('Payroll', 'a file tile'));
ok('the refusal says nothing was changed, and who can', strpos(dashFileRestoreSays(array('Payroll')), 'Not restored; nothing was changed. In that version the tile Payroll reads') === 0
    && strpos(dashFileRestoreSays(array('A', 'B')), 'the tiles A and B read') !== false && dashFileRestoreSays(array()) === '');
ok('the restore action asks before it writes', ($p1 = strpos($src, 'dashFileRestoreRefused($stateDec, $dfBack')) !== false && $p1 < strpos($src, '[\'TITLE\' => $newTitle, \'STATE_DATA\' => $stateRaw]'));
ok('a replace is by the import\'s ID and its owner', strpos($src, "'replace_denied'") !== false && strpos($src, '(int)$dfRes[\'id\'] !== $dfReplaceId') !== false
    && strpos($src, 'strtoupper(trim((string)$dfOld[\'USER_ID\'])) !== strtoupper(trim((string)$currentUserKey))') !== false);

// ---- (filetile3) deleting an import a dashboard reads (manage_imports.php)
if (isset($argv[3]) && is_file($argv[3])) {
    $isrc = file_get_contents($argv[3]);
    foreach (array('pnbImportDashboardTitles', 'pnbImportDashboardsSays') as $fn) { eval(lift($isrc, $fn)); }
    $rows = array(
        array('ID' => 1, 'SHORT_ID' => 'one', 'TITLE' => 'Budget board', 'STATE' => json_encode(array('tiles' => array(array('source' => 'file', 'file' => 7), array('source' => 'file', 'file' => '7'))))),
        array('ID' => 2, 'SHORT_ID' => 'two', 'TITLE' => '', 'STATE' => json_encode(array('tiles' => array(array('source' => 'FILE', 'file' => '7'))))),
        array('ID' => 3, 'SHORT_ID' => 'three', 'TITLE' => 'Other', 'STATE' => json_encode(array('tiles' => array(array('source' => 'file', 'file' => 70), array('source' => 'live', 'file' => 7, 'report' => 'x'))))),
        array('ID' => 4, 'SHORT_ID' => 'four', 'TITLE' => 'Broken', 'STATE' => '{not json'));
    ok('the dashboards on a file, once each, by title or ID', pnbImportDashboardTitles($rows, 7) === array('Budget board', 'two'), pnbImportDashboardTitles($rows, 7));
    ok('...none for a file no tile reads', pnbImportDashboardTitles($rows, 8) === array());
    ok('one dashboard is named', pnbImportDashboardsSays('BUDGET', array('Budget board')) === 'BUDGET is read by the dashboard Budget board. If it is deleted, its tiles on this file say the file was deleted, for everyone who opens it.', pnbImportDashboardsSays('BUDGET', array('Budget board')));
    ok('several are counted and listed', strpos(pnbImportDashboardsSays('B', array('x', 'y', 'z')), 'B is read by 3 dashboards: x, y and z. If it is deleted, their tiles') === 0);
    ok('more than five are cut short', strpos(pnbImportDashboardsSays('B', array('a', 'b', 'c', 'd', 'e', 'f', 'g')), '7 dashboards: a, b, c, d, e and 2 more.') !== false, pnbImportDashboardsSays('B', array('a', 'b', 'c', 'd', 'e', 'f', 'g')));
    $pd = strpos($isrc, "pnbImportDashboards(\$id)"); $pq = strpos($isrc, 'DELETE FROM PENUMBRA_IMPORTS WHERE ID = :id');
    ok('the delete asks before anything goes, unless forced', $pd !== false && $pq !== false && $pd < $pq && strpos($isrc, "if (empty(\$data['force'])) {") !== false && strpos($isrc, "'in_use' => true") !== false);
} else { ok('manage_imports.php given', false); }

// ---- the endpoint's own text: every branch refuses before it reads
ok('file_rows checks the dashboard\'s readers by the SAVED layout', strpos($src, 'dashCanView($dfRow, $currentUserKey, $isAdmin, $user_ouc, $userGrants)') !== false && strpos($src, '$dfMay = in_array($dfId, dashFileIds($dfState), true);') !== false);
ok('...and refuses before it says whether the file exists', strpos($src, "if (!\$dfMay) { dashFileFail(403") < strpos($src, "if (!\$dfImp) { dashFileFail(404") && strpos($src, "if (!\$dfMay) { dashFileFail(403") !== false);
ok('an upload needs the right to create an import', strpos($src, "if (!\$isAdmin && penumbraImportGrantScope(\$userGrants) !== '*') {") !== false);
ok('both saves pass the gate', substr_count($src, '$dashFileNo = dashFileRefused($decoded,') === 2 && substr_count($src, "'file_refused' => true") === 4);   // the two saves, a restore (filetile3), and putting a deleted dashboard back (dashundel)
fwrite(STDERR, "srv: $n checks, $bad failed\n");
exit($bad ? 1 : 0);
