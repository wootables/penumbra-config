<?php
// manage_imports.php action=list_for_report (stage): names= for every editor, MINE for everyone, USER_ID for editors.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}manage_imports.php (contrast: {$LIVE}manage_imports.php)\n";

$HTTP = 200;
function pnb_http($c = null) { global $HTTP; if ($c !== null) $HTTP = $c; return $HTTP; }
function penumbraReportTagsOf($sid) { return array(); }
function checkAuthorization($list, $user, $ouc) {   // the access list, simply: a comma list of Unity IDs
    foreach (explode(',', (string)$list) as $u) if (strtolower(trim($u)) === strtolower(trim($user))) return true;
    return false;
}
$Q = array();
$REPORT = array('ID' => 10, 'OWNER_ID' => 'alice', 'AUTHORIZED' => 'vic');
$IMPORTS = array(   // ID => USER_ID, REPORT_ID, IMPORT_NAME
    array('ID' => 100, 'USER_ID' => 'alice', 'REPORT_ID' => null, 'IMPORT_NAME' => 'LIST'),
    array('ID' => 103, 'USER_ID' => 'alice', 'REPORT_ID' => null, 'IMPORT_NAME' => 'LIST'),   // an older LIST of hers (listed after)
    array('ID' => 104, 'USER_ID' => 'alice', 'REPORT_ID' => 10, 'IMPORT_NAME' => 'LINKED'),
    array('ID' => 112, 'USER_ID' => 'vic', 'REPORT_ID' => 10, 'IMPORT_NAME' => 'VICS'),
    array('ID' => 101, 'USER_ID' => 'bob', 'REPORT_ID' => null, 'IMPORT_NAME' => 'LIST'),
);
function queryViaOci8($sql, $binds = array()) {
    global $Q, $REPORT, $IMPORTS;
    $Q[] = array($sql, $binds);
    $row = function ($im) { return array('ID' => $im['ID'], 'USER_ID' => $im['USER_ID'], 'IMPORT_NAME' => $im['IMPORT_NAME'], 'FILENAME' => 'f.csv', 'ROW_COUNT' => 3, 'CREATED_AT' => '2026-12-01 00:00:00'); };
    if (strpos($sql, 'FROM PENUMBRA_REPORTS WHERE TRIM(SHORT_ID) = :sid') !== false) {
        return $binds[':sid'] === 'ALICE_RPT' ? array($REPORT) : array();
    }
    if (strpos($sql, 'FROM PENUMBRA_IMPORTS WHERE REPORT_ID = :rid') !== false) {
        $out = array();
        foreach ($IMPORTS as $im) if ($im['REPORT_ID'] === (int)$binds[':rid']) $out[] = $row($im);
        if (strpos($sql, 'USER_ID,') === false) foreach ($out as $i => $r) unset($out[$i]['USER_ID']);   // live: no USER_ID column
        return $out;
    }
    if (strpos($sql, 'WHERE UPPER(TRIM(USER_ID)) = UPPER(:own) AND UPPER(TRIM(IMPORT_NAME)) IN (') !== false) {
        $names = array(); foreach ($binds as $k => $v) if ($k !== ':own') $names[$v] = true;
        $out = array();
        foreach ($IMPORTS as $im) if (strtoupper($im['USER_ID']) === strtoupper($binds[':own']) && isset($names[strtoupper($im['IMPORT_NAME'])])) $out[] = $row($im);
        if (strpos($sql, 'USER_ID,') === false) foreach ($out as $i => $r) unset($out[$i]['USER_ID']);
        return $out;
    }
    throw new Exception('unexpected query: ' . $sql);
}
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraIsReportOwner', 'penumbraReportGrantMatches', 'penumbraWildcardMatch'));
$mk = function ($file, $fn) {
    $src = file_get_contents($file);
    $blk = pnb_cut($src, "if (\$action === 'list_for_report') {", "\n}\n", true, true);   // through its closing brace at column 0
    $n = 0;
    $blk = str_replace("require_once __DIR__ . '/report_auth.php';", '', $blk, $n);
    if ($n !== 1) { fwrite(STDERR, "report_auth require not found in $file\n"); exit(3); }
    $blk = str_replace(array('exit;', 'http_response_code('), array('return;', 'pnb_http('), $blk);
    eval('function ' . $fn . '($action, $isAdmin, $currentUserKey, $userGrants, $user_ouc) {' . "\n" . $blk . "\n}");
};
$mk($STAGE . 'manage_imports.php', 'pnb_lfr_stage');
$mk($LIVE . 'manage_imports.php', 'pnb_lfr_live');

function lfr($who, $isAdmin, $grants, $names = null, $live = false) {
    global $HTTP, $Q;
    $HTTP = 200; $Q = array();
    $_GET = array('action' => 'list_for_report', 'report_id' => 'ALICE_RPT');
    if ($names !== null) $_GET['names'] = $names;
    ob_start();
    if ($live) pnb_lfr_live('list_for_report', $isAdmin, $who, $grants, ''); else pnb_lfr_stage('list_for_report', $isAdmin, $who, $grants, '');
    $j = json_decode(ob_get_clean(), true);
    $by = array();
    if (isset($j['data']) && is_array($j['data'])) foreach ($j['data'] as $r) $by[$r['ID']] = $r;
    return array($HTTP, $j, $by);
}
$BOBG = array('reports' => array(array('pattern' => 'ALICE_RPT')));

// A viewer (on the access list): the linked imports, MINE, no USER_ID, names= not honored
list($c, $j, $by) = lfr('vic', false, array(), 'LIST');
ok($c === 200 && array_keys($by) === array(104, 112), 'viewer: the linked imports only (names= is for editors)', array_keys($by));
ok($by[104]['MINE'] === 0 && $by[112]['MINE'] === 1, 'viewer: MINE says which is theirs', $by);
ok(!array_key_exists('USER_ID', $by[104]) && !array_key_exists('USER_ID', $by[112]), 'viewer: no USER_ID', $by);
ok(count($Q) === 2, 'viewer: no owner-name query', count($Q));
// The owner: names= now honored, USER_ID kept
list($c, $j, $by) = lfr('alice', false, array(), 'LIST,LINKED,NOPE');
ok($c === 200 && array_keys($by) === array(104, 112, 100), 'owner: linked + her LIST by name (the newest), LINKED not twice', array_keys($by));
ok($by[100]['MINE'] === 1 && $by[100]['USER_ID'] === 'alice' && $by[112]['MINE'] === 0 && $by[112]['USER_ID'] === 'vic', 'owner: MINE and USER_ID', $by);
list($c, $j, $by) = lfr('alice', false, array(), 'LIST', true);
ok($c === 200 && array_keys($by) === array(104, 112) && !isset($by[104]['MINE']), 'live contrast: the owner got the linked ones only, no MINE', array_keys($by));
// A report-grant editor: names= honored (the OWNER's imports by name, not their own), USER_ID kept
list($c, $j, $by) = lfr('bob', false, $BOBG, 'LIST');
ok($c === 200 && array_keys($by) === array(104, 112, 100), 'grant editor: alice\'s LIST by name, not bob\'s', array_keys($by));
ok($by[100]['MINE'] === 0 && $by[100]['USER_ID'] === 'alice', 'grant editor: MINE 0, USER_ID alice', $by[100]);
ok(isset($Q[2]) && $Q[2][1][':own'] === 'alice', 'grant editor: the name query asks for the OWNER\'s imports', isset($Q[2]) ? $Q[2][1] : $Q);
// An administrator: as before, plus MINE / USER_ID
list($c, $j, $by) = lfr('root', true, array(), 'LIST');
ok($c === 200 && array_keys($by) === array(104, 112, 100) && $by[100]['MINE'] === 0 && $by[100]['USER_ID'] === 'alice', 'admin: names= as before, with MINE and USER_ID', $by);
// No names= at all: no name query for an editor either
list($c, $j, $by) = lfr('alice', false, array());
ok($c === 200 && array_keys($by) === array(104, 112) && count($Q) === 2, 'owner, no names=: linked only, two queries');
// Not on the list, no grant
list($c, $j, $by) = lfr('zed', false, array(), 'LIST');
ok($c === 403 && $j['status'] === 'error', 'a stranger: 403', array($c, $j));
done();
