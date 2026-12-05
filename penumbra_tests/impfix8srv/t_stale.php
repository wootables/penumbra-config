<?php
// query.php's lookup BY NAME when the import ID a run sent is gone (a stale ref). The block is cut out of query.php
// (stage, and the code before impfix8) and run for each caller over a stub that records the SQL and its binds. Here:
// the placeholders and the binds match exactly (a bind the SQL lacks is ORA-01036 under OCI8, one it lacks a value for
// ORA-01008). t_stale_sql.py then runs each recorded statement in SQLite over a small PENUMBRA_IMPORTS to say which
// import each caller gets.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}query.php (contrast: {$LIVE}query.php)\n";
$from = '                $_impGrantScope = $isAdmin ? null : penumbraImportGrantScope($userGrants);';
$to   = '                // (apibatch5 #18) No such import, or its row could not be read';
$blk  = pnb_cut(file_get_contents($STAGE . 'query.php'), $from, $to);
$blkL = pnb_cut(file_get_contents($LIVE . 'query.php'), $from, $to);
function penumbraImportGrantScope($g) { return $g; }
function queryViaOci8($sql, $binds = array()) { $GLOBALS['REC'][] = array('sql' => $sql, 'binds' => $binds); return array(); }
function runBlock($code, $v) {
    $GLOBALS['REC'] = array();
    extract($v);
    $meta = null;
    $importName = 'budget ';
    eval($code);
    return $GLOBALS['REC'];
}
$own77 = array('ID' => 77, 'OWNER_ID' => 'ownr');
$own88 = array('ID' => 88, 'OWNER_ID' => 'ownr');
$C = array(
    'S1'  => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'ad',  'permRow' => $own77, 'report_id_num' => 77),
    'S2'  => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'ad',  'permRow' => $own88, 'report_id_num' => 88),
    'S3'  => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'ad'),
    'S4'  => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'me',  'permRow' => $own88, 'report_id_num' => 88),
    'S5'  => array('isAdmin' => false, 'userGrants' => '*',        'currentUserKey' => 'me',  'permRow' => $own88, 'report_id_num' => 88),
    'S6'  => array('isAdmin' => false, 'userGrants' => array(5),   'currentUserKey' => 'me',  'permRow' => $own88, 'report_id_num' => 88),
    'S7'  => array('isAdmin' => false, 'userGrants' => null,       'currentUserKey' => 'me',  'permRow' => $own77, 'report_id_num' => 77),
    'S8'  => array('isAdmin' => false, 'userGrants' => null,       'currentUserKey' => 'me',  'permRow' => $own88, 'report_id_num' => 88),
    'S9'  => array('isAdmin' => false, 'userGrants' => null,       'currentUserKey' => 'nobody', 'permRow' => $own88, 'report_id_num' => 88),
    'S10' => array('isAdmin' => false, 'userGrants' => null,       'currentUserKey' => 'me2'),
    'S11' => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'ad',  'permRow' => array('ID' => 88, 'OWNER_ID' => ' Ownr '), 'report_id_num' => 88),
    'S12' => array('isAdmin' => true,  'userGrants' => null,       'currentUserKey' => 'ad',  'permRow' => $own88, 'report_id_num' => 77),
);
$out = array();
$bindBad = array();
foreach (array('stage' => $blk, 'live' => $blkL) as $which => $code) {
    foreach ($C as $name => $v) {
        $rec = runBlock($code, $v);
        if (count($rec) !== 1) { $bindBad[] = "$which $name: " . count($rec) . ' queries'; continue; }
        $sql = $rec[0]['sql'];
        $bare = preg_replace("/'(?:[^']|'')*'/", "''", $sql);
        preg_match_all('/:([A-Za-z_][A-Za-z0-9_]*)/', $bare, $m);
        $ph = array_values(array_unique($m[1])); sort($ph);
        $bk = array_map(function ($k) { return ltrim($k, ':'); }, array_keys($rec[0]['binds'])); sort($bk);
        if ($ph !== $bk) $bindBad[] = "$which $name: SQL " . implode(',', $ph) . ' / binds ' . implode(',', $bk);
        $out[] = array('case' => $name, 'which' => $which, 'sql' => $sql, 'binds' => $rec[0]['binds']);
    }
}
ok(!$bindBad, 'every statement (12 callers, stage and live): one query, its placeholders and binds the same', implode(' | ', $bindBad));
$st = $out[0]['sql'];
ok(strpos($st, ':isadm') === false && strpos($st, 'UPPER(TRIM(USER_ID)) = :own') !== false && strpos($st, 'ORDER BY CASE WHEN :wide = 0 THEN 3') !== false,
   'stage: no "any user" switch; the owner and the order', $st);
ok(strpos($out[12]['sql'], ':isadm = 1 OR') !== false, 'live: :isadm = 1 opened every user\'s imports', $out[12]['sql']);
$tmp = getenv('PNB_TMP');
if ($tmp) { file_put_contents(rtrim($tmp, '/\\') . '/stale_cases.json', json_encode($out)); echo "  (wrote " . count($out) . " statements for t_stale_sql)\n"; }
done();
