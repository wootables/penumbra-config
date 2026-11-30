<?php
/**
 * autoid (2026-11-29): a new report's Report ID made from its title.
 *
 *   php.exe -n run.php                 test LIVE
 *   php.exe -n run.php --app=<dir>     test a staged copy (penumbra_short_id.php, suggest_short_id.php, js/main.js,
 *                                      index.php, save_server_state.php and penumbra_search.php, each from <dir> when
 *                                      there, else live)
 *   php.exe -n run.php --mutants       every mutant in mutants.json must turn the suite red
 *
 * A: pnbIdSuggestBase() over fixture.json, title for title: the 101 saved reports' titles of 2026-11-29 (weights from the
 *    OTHER 100 titles, as the endpoint has them when a report is new) plus edge titles. The fixture is the reference
 *    script's output (scratchpad autoid/ref.py): it reproduces 15 exact and 50 close of the 78 hand-typed IDs.
 * B: candidates (shapes, -2..-6, grant patterns, URL-safe, never all digits) and the pick (any letter case, reserved).
 * C: suggest_short_id.php's reserved rule = save_server_state.php's pnbSaveReservedId(), both lifted by name.
 * D: the endpoint and the dialog wiring, by meaning-bearing text.
 */
$LIVE = '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra';
$app = null; $mutants = false; $libOverride = null;
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--app=') === 0) $app = substr($a, 6);
    elseif ($a === '--mutants') $mutants = true;
    elseif (strpos($a, '--lib=') === 0) $libOverride = substr($a, 6);
}
function src_path($rel) {
    global $app, $LIVE;
    if ($app !== null && file_exists($app . DIRECTORY_SEPARATOR . $rel)) return $app . DIRECTORY_SEPARATOR . $rel;
    return $LIVE . DIRECTORY_SEPARATOR . $rel;
}

if ($mutants) {
    $muts = json_decode(file_get_contents(__DIR__ . '/mutants.json'), true);
    $bad = 0;
    foreach ($muts as $m) {
        $file = src_path($m['file']);
        $src = file_get_contents($file);
        $n = substr_count($src, $m['find']);
        if ($n !== 1) { echo "STALE  {$m['name']}: anchor found $n times in {$m['file']}\n"; $bad++; continue; }
        $dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_autoid_' . getmypid() . '_' . $m['name'];
        @mkdir($dir); @mkdir($dir . DIRECTORY_SEPARATOR . 'js');
        file_put_contents($dir . DIRECTORY_SEPARATOR . $m['file'], str_replace($m['find'], $m['repl'], $src));
        // the other files come from the tested app: copy the ones the suite reads
        foreach (array('penumbra_short_id.php', 'suggest_short_id.php', 'js' . DIRECTORY_SEPARATOR . 'main.js', 'index.php', 'save_server_state.php', 'penumbra_search.php') as $rel) {
            $rel = str_replace('/', DIRECTORY_SEPARATOR, $rel);
            $to = $dir . DIRECTORY_SEPARATOR . $rel;
            if (!file_exists($to)) copy(src_path($rel), $to);
        }
        $cmd = escapeshellarg(PHP_BINARY) . ' -n ' . escapeshellarg(__FILE__) . ' ' . escapeshellarg('--app=' . $dir);
        exec($cmd . ' 2>&1', $out, $rc);
        $red = $rc !== 0;
        echo ($red ? 'BITES  ' : 'SURVIVES ') . $m['name'] . "\n";
        if (!$red) $bad++;
        foreach (glob($dir . DIRECTORY_SEPARATOR . '{,js' . DIRECTORY_SEPARATOR . '}*', GLOB_BRACE) as $f) if (is_file($f)) unlink($f);
        @rmdir($dir . DIRECTORY_SEPARATOR . 'js'); @rmdir($dir);
        $out = array();
    }
    echo $bad ? "\nMUTANTS: $bad not biting\n" : "\nMUTANTS: all " . count($muts) . " bite\n";
    exit($bad ? 1 : 0);
}

echo "autoid: lib " . src_path('penumbra_short_id.php') . "\n";
require_once src_path('penumbra_search.php');       // penumbra_fold
require_once src_path('penumbra_short_id.php');

$pass = 0; $fail = 0; $reds = array();
function check($tag, $got, $want) {
    global $pass, $fail, $reds;
    if ($got === $want) { $pass++; return; }
    $fail++; $reds[] = $tag;
    echo "  FAIL $tag\n       got:  " . var_export($got, true) . "\n       want: " . var_export($want, true) . "\n";
}

// ---- A: the fixture ----
$fx = json_decode(file_get_contents(__DIR__ . '/fixture.json'), true);
$corpus = array();
foreach ($fx as $r) if ($r['others'] === 'corpus-minus-self') $corpus[] = $r['title'];
$dfAll = pnbIdSuggestDf($corpus);
foreach ($fx as $i => $r) {
    if ($r['others'] === 'corpus-minus-self') {
        $k = array_search($r['title'], $corpus, true);
        $others = $corpus; array_splice($others, $k, 1);
        // a duplicate title: the other copy stays among the others (the reference does the same by position)
        $df = pnbIdSuggestDf($others); $n = count($others);
    } else { $df = $dfAll; $n = count($corpus); }
    check('A' . $i . ' ' . $r['title'], pnbIdSuggestBase($r['title'], $df, $n), $r['want']);
}
// what the suggestion is for: the readers' own habits, kept as named checks
$named = array(
    'Awards by Unit Over the Past 5 Fiscal Years-to-Date' => 'awdunit',
    'Financial Interest & External Professional Activities' => 'fi-epa',
    'RPT Sponsored Programs Report (dev)' => 'rpt-dev',
    'CVM NIH and USDA Awards and Proposals by Fiscal Year, FY 2021 - Present' => 'cvmnihusda',
    'eIRB: protocol type summary' => 'eirbprotsum',
    'OSP Baseline: Award Modifications FY24-FY26' => 'osp-baseline-mods',
    'Jacob Jones: DOD Awards' => 'jjdodawd',
    'COI Flag Summary Data (nested)' => 'coiflagsum-nested',
    '2024 Awards' => 'awd2024',
    'R' . "\u{e9}" . 'sum' . "\u{e9}" . ' review queue' => 'resume-review-queue',
);
foreach ($named as $t => $want) {
    // as the endpoint sees it for a new report: weighed against the OTHER titles
    $others = $corpus; $k = array_search($t, $others, true);
    if ($k !== false) array_splice($others, $k, 1);
    check('N ' . $t, pnbIdSuggestBase($t, pnbIdSuggestDf($others), count($others)), $want);
}
foreach (array('', '   ', 'Your Report Data', '<b>Your Report Data</b>', 'untitled', '12345', "\u{41d}\u{430}\u{433}\u{440}\u{430}\u{434}\u{44b}") as $t) {
    check('G none from ' . var_export($t, true), pnbIdSuggestBase($t, $dfAll, count($corpus)), '');
}
check('G generic', pnbIdSuggestIsGeneric(' Your  Report Data '), true);
check('G not generic', pnbIdSuggestIsGeneric('Awards by Unit'), false);

// ---- B: candidates and the pick ----
$c = pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), true, array());
check('B admin first', $c[0], 'awdunit');
check('B admin ladder', array_slice($c, -5), array('awdunit-2', 'awdunit-3', 'awdunit-4', 'awdunit-5', 'awdunit-6'));
check('B unique', count($c), count(array_unique($c)));
$c = pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array('ORIED_*', 'awdunit', 'x*y'));
check('B grant seeded', $c[0], 'ORIED_awdunit');
check('B grant both stars', in_array('xawdunity', $c, true), true);
check('B grant exact pattern skipped', in_array('awdunit', $c, true), false);
check('B no star pattern -> none', pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array('rpt')), array());
check('B no grant -> none', pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array()), array());
check('B unsafe pattern dropped', pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array('a b*')), array());
check('B generic -> none', pnbIdSuggestCandidates('Your Report Data', $dfAll, count($corpus), true, array()), array());
$c = pnbIdSuggestCandidates('Coi 2', $dfAll, count($corpus), true, array());
check('B ends in a number counts on', in_array('coi-3', $c, true) || !in_array('coi-2-2', $c, true), true);
check('B grant pattern makes a number', in_array('12e3', pnbIdSuggestCandidates('E3', $dfAll, count($corpus), false, array('12*')), true), false);
check('B grant pattern makes a number (control)', pnbIdSuggestCandidates('E3', $dfAll, count($corpus), false, array('x12*'))[0], 'x12e3');
foreach (pnbIdSuggestCandidates('2024', $dfAll, count($corpus), true, array()) as $x) check('B never digits ' . $x, is_numeric($x), false);
// (2026-11-29, autoid sweep)
$c = pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array('ORIED_*_*'));
check('B sweep two stars: the base once', $c[0], 'ORIED_awdunit_');
foreach ($c as $x) check('B sweep two stars: still the grant ' . $x, pnbIdSuggestPatternMatch('ORIED_*_*', $x), true);
check('B sweep tag holder gets the plain ID', pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array(), true)[0], 'awdunit');
check('B sweep tag holder: pattern forms first', pnbIdSuggestCandidates('Awards by Unit', $dfAll, count($corpus), false, array('ORIED_*'), true)[0], 'ORIED_awdunit');
check('B sweep a year is no counter', array_slice(pnbIdSuggestCandidates('Interdisciplinary 2024', $dfAll, count($corpus), true, array()), -1), array('interdisc-2024-6'));
check('B sweep a numeric base gets an r', pnbIdSuggestBase('1E5', $dfAll, count($corpus)), 'r1e5');
check('B sweep pattern match', array(pnbIdSuggestPatternMatch('oried_*', 'ORIED_x'), pnbIdSuggestPatternMatch('ab*', 'a.x')), array(true, false));
$cands = array('awdunit', 'awdunit-2', 'awdunit-3');
check('P free', pnbIdSuggestPick($cands, array('other')), 'awdunit');
check('P taken exact', pnbIdSuggestPick($cands, array('awdunit')), 'awdunit-2');
check('P taken other case', pnbIdSuggestPick($cands, array('AwdUnit', ' awdunit-2 ')), 'awdunit-3');
check('P all taken', pnbIdSuggestPick($cands, $cands), '');
check('P reserved skipped', pnbIdSuggestPick(array('penumbra_log', 'pl'), array(), function ($s) { return $s === 'penumbra_log' ? 'reserved' : ''; }), 'pl');

// ---- C: the reserved rule, the endpoint's against the save's ----
$saveSrc = file_get_contents(src_path('save_server_state.php'));
$sugSrc = file_get_contents(src_path('suggest_short_id.php'));
function lift($src, $name) {
    if (!preg_match('/\nfunction ' . $name . '\(.*?\r?\n\}\r?\n/s', $src, $m)) return null;
    return $m[0];
}
$a = lift($saveSrc, 'pnbSaveReservedId'); $b = lift($sugSrc, 'pnbSuggestReservedWhy');
check('C lift save', $a !== null, true);
check('C lift suggest', $b !== null, true);
if ($a !== null && $b !== null) {
    if (!function_exists('penumbraSystemShortIds')) { function penumbraSystemShortIds() { return array('__HOME__', 'Penumbra_Tool_X'); } }
    eval($a); eval($b);
    foreach (array('__HOME__', '__x__', 'penumbra_log', 'PENUMBRA_REPORT_LIST', 'penumbra_tool_x', 'awdunit', '__half', 'log') as $t) {
        check('C same answer ' . $t, pnbSuggestReservedWhy($t) !== '', pnbSaveReservedId($t) !== '');
    }
}

// ---- D: the wiring ----
check('D endpoint lib', (bool)preg_match("/require_once __DIR__ \. '\/penumbra_short_id\.php'/", $sugSrc), true);
check('D endpoint auth', strpos($sugSrc, 'penumbraDenyUnauthenticated()') !== false && strpos($sugSrc, 'empty($currentUserKey)') !== false, true);
check('D endpoint generic', strpos($sugSrc, 'pnbIdSuggestIsGeneric($title)') !== false, true);
check('D endpoint grants only for non-admin', (bool)preg_match('/if \(!\$isAdmin && is_array\(\$userGrants\)/', $sugSrc), true);
check('D endpoint pick with reserved', strpos($sugSrc, "pnbIdSuggestPick(\$cands, \$ids, 'pnbSuggestReservedWhy')") !== false, true);
check('D endpoint all ids and titles', strpos($sugSrc, 'SELECT TRIM(SHORT_ID) AS SID, TITLE, OWNER_ID, AUTHORIZED FROM PENUMBRA_REPORTS') !== false, true);
// (autoid sweep) the endpoint
check('D sweep title must be a string', strpos($sugSrc, "(isset(\$_GET['title']) && is_string(\$_GET['title']))") !== false, true);
check('D sweep orphaned task IDs taken', strpos($sugSrc, 'SELECT DISTINCT TRIM(REPORT_ID) AS RID FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS') !== false
    && strpos($sugSrc, "if (\$r['RID'] !== null && \$r['RID'] !== '') \$ids[] = (string)\$r['RID'];") !== false, true);
check('D sweep weights only from titles the caller may open', (bool)preg_match('/\$ids\[\] = \(string\)\$r\[\'SID\'\];\r?\n\s*if \(!pnbSuggestMayOpen\(\$r, \$isAdmin, \$currentUserKey, \$userGrants, \$user_ouc\)\) continue;/', $sugSrc), true);
check('D sweep tag holders', strpos($sugSrc, "pnbIdSuggestCandidates(\$title, pnbIdSuggestDf(\$titles), count(\$titles), (bool)\$isAdmin, \$patterns, \$tagHolder)") !== false
    && strpos($sugSrc, "\$tagHolder = !\$isAdmin && is_array(\$userGrants) && !empty(\$userGrants['tags']);") !== false, true);
check('D sweep catches every error', strpos($sugSrc, '} catch (Throwable $e) {') !== false && strpos($sugSrc, "require_once 'report_auth.php';") !== false, true);
// pnbSuggestMayOpen, lifted and driven with stubs
$mo = lift($sugSrc, 'pnbSuggestMayOpen');
check('C lift may-open', $mo !== null, true);
if ($mo !== null) {
    if (!function_exists('penumbraIsReportOwner')) { function penumbraIsReportOwner($o, $k) { return strtolower(trim((string)$o)) === strtolower(trim((string)$k)); } }
    if (!function_exists('penumbraReportGrantMatches')) { function penumbraReportGrantMatches($g, $sid) { foreach ((array)$g['reports'] as $r) if (pnbIdSuggestPatternMatch($r['pattern'], $sid)) return true; return false; } }
    if (!function_exists('checkAuthorization')) { function checkAuthorization($list, $u, $ouc) { return in_array($u, array_map('trim', explode(',', (string)$list)), true) || stripos((string)$list, 'public') !== false; } }
    eval($mo);
    $g = array('reports' => array(array('pattern' => 'oried_*')));
    $row = function ($sid, $owner, $auth) { return array('SID' => $sid, 'OWNER_ID' => $owner, 'AUTHORIZED' => $auth); };
    check('C may-open admin', pnbSuggestMayOpen($row('x', 'z', ''), true, 'me', $g, ''), true);
    check('C may-open owner', pnbSuggestMayOpen($row('x', 'me', ''), false, 'me', $g, ''), true);
    check('C may-open grant', pnbSuggestMayOpen($row('oried_a', 'z', ''), false, 'me', $g, ''), true);
    check('C may-open listed', pnbSuggestMayOpen($row('x', 'z', 'a, me'), false, 'me', $g, ''), true);
    check('C may-open not', pnbSuggestMayOpen($row('x', 'z', 'a, b'), false, 'me', $g, ''), false);
}
$js = file_get_contents(src_path('js' . DIRECTORY_SEPARATOR . 'main.js'));
check('D js asks the endpoint', strpos($js, "url: 'suggest_short_id.php'") !== false, true);
check('D js new report suggests first', (bool)preg_match("/_pnbIdAuto = true;\r?\n\s*if \(!\(await _pnbSuggestIdFromTitle\(\\$\('#serverSaveTitleInput'\)\.val\(\)\)\) && _pnbIdAuto\) await generateAndCheckRandomId\(\);/", $js), true);
check('D js typed ID stops following', (bool)preg_match("/on\('input', '#serverSaveIdInput', _pnbIdBoxInput = function \(e\) \{\r?\n\s*clearTimeout\(serverIdCheckTimeout\);\r?\n\s*if \(e && e\.originalEvent\) _pnbIdFollowStop\(\);/", $js), true);
check('D js save waits for the title ID', (bool)preg_match("/on\('click', '#confirmServerSaveBtn', async function \(\) \{\r?\n\s*await _pnbIdFlush\(\);/", $js), true);
check('D js following stops as the save goes out', (bool)preg_match("/_pnbIdFollowStop\(\);   \/\/ \(autoid\) the ID going out is the one read above[^\r\n]*\r?\n\s*try \{\r?\n\s*const response = await \\$\.ajax\(\{\r?\n\s*url: 'save_server_state\.php',/", $js), true);
// (autoid sweep) the dialog
check('D sweep 403 -> the real sign-in handler', strpos($js, 'handleSessionExpired();') === false
    && strpos($js, "if (e && e.statusText !== 'timeout' && (e.status === 0 || e.status === 403)) {") !== false, true);
check('D sweep a timeout', strpos($js, "url: 'suggest_short_id.php', type: 'GET', dataType: 'json', timeout: 4000,") !== false, true);
check('D sweep the box set through its handler', strpos($js, "if (typeof _pnbIdBoxInput === 'function') _pnbIdBoxInput.call(el, {}); else \$(el).trigger('input');") !== false
    && strpos($js, "if (String(\$('#serverSaveIdInput').val() || '').trim() !== id) _pnbIdSet(id);") !== false, true);
check('D sweep flush only when something is pending', strpos($js, 'if (!_pnbIdSuggestTimer && !_pnbIdInFlight) return;') !== false, true);
check('D sweep From title only for a new report', strpos($js, "\$('#suggestTitleIdBtn').toggle(!currentId);") !== false, true);
check('D sweep From title re-enabled', strpos($js, "try { made = await _pnbSuggestIdFromTitle(\$('#serverSaveTitleInput').val()); } finally { \$b.prop('disabled', false); }") !== false, true);
check('D sweep an old availability answer dropped', strpos($js, "if (String(\$input.val() || '').trim() !== shortId) return;   // (autoid sweep)") !== false, true);
check('D sweep Generate yields to a newer ask', strpos($js, "} else if (_gSeq !== null && _gSeq !== _pnbIdSuggestSeq) {") !== false, true);
check('D sweep follow errors caught', strpos($js, "}).catch(function () { });\r\n        }, 450);") !== false || strpos($js, "}).catch(function () { });\n        }, 450);") !== false, true);
check('D js generate stops following', (bool)preg_match("/on\('click', '#generateRandomIdBtn', function \(\) \{\r?\n\s*_pnbIdFollowStop\(\);/", $js), true);
check('D js stale answer dropped', strpos($js, "if (seq !== _pnbIdSuggestSeq || !_pnbIdAuto || _serverSaveCopyMode) return true;") !== false, true);
check('D js existing report keeps its ID', substr_count($js, "new URLSearchParams(window.location.search).get('id')") >= 2 && strpos($js, "if (new URLSearchParams(window.location.search).get('id')) return true;") !== false, true);
check('D js both title fields follow', substr_count($js, 'window.penumbraIdFollowTitle(') === 2, true);
check('D js generate seeded from grant', substr_count($js, "_copyIdCandidate();   // (autoid)") === 2 && strpos($js, "let newId = _copyIdCandidate();   // (autoid) was generateRandomShortId()") !== false, true);
check('D js open resets', strpos($js, "_pnbIdFollowStop();   // (autoid) nothing from the last open answers into this one") !== false, true);
$idx = file_get_contents(src_path('index.php'));
check('D button', strpos($idx, '<button id="suggestTitleIdBtn"') !== false, true);
check('D js button', strpos($js, "on('click', '#suggestTitleIdBtn'") !== false, true);
check('D hover card says so', strpos($idx, 'A new report&#39;s ID is made from its title') !== false, true);

echo "\nautoid: $pass passed, $fail failed\n";
if ($fail) { echo "RED: " . implode(' | ', array_slice($reds, 0, 12)) . "\n"; exit(1); }
echo "GREEN\n";
exit(0);
